using Ascend.Api.Dtos.Climbs;
using Ascend.Api.Dtos.Photos;
using Ascend.Api.Dtos.Sessions;
using Ascend.Api.Exceptions;
using Ascend.Api.Models;
using Ascend.Api.Services;
using Ascend.Api.Tests.Fakes;
using Ascend.Api.Validation;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Ascend.Api.Tests.Services;

// Adding photos to sessions and climbs, and cleaning up those no longer used: MediaService
// together with the two services that attach its photos.
public sealed class PhotoTests : IDisposable
{
    private readonly TestDb _testDb = new();
    private readonly TestMedia _media = new();

    public void Dispose() => _testDb.Dispose();

    // Each call gets its own context, like separate requests.
    private async Task<T> SessionsAsync<T>(Func<SessionService, Task<T>> call)
    {
        using var db = _testDb.CreateContext();
        return await call(_media.CreateSessionService(db));
    }

    private async Task<T> ClimbsAsync<T>(Func<ClimbService, Task<T>> call)
    {
        using var db = _testDb.CreateContext();
        return await call(_media.CreateClimbService(db));
    }

    private async Task CleanUpAsync()
    {
        using var db = _testDb.CreateContext();
        await _media.CreateMediaService(db).DeleteUnusedAsync(CancellationToken.None);
    }

    private async Task<int> AddUserAsync(string username)
    {
        using var db = _testDb.CreateContext();
        var user = TestUser.Create(username);
        db.Users.Add(user);
        await db.SaveChangesAsync();
        return user.Id;
    }

    // A session with one climb in it.
    private async Task<(int SessionId, SessionClimbResponse Entry)> AddSessionAsync(int userId)
    {
        var session = await SessionsAsync(s => s.CreateSessionAsync(
            userId, new SaveSessionRequest { Date = new DateOnly(2026, 12, 23) }));
        var entry = await SessionsAsync(s => s.AddClimbAsync(userId, session.Id, new AddSessionClimbRequest
        {
            NewClimb = new CreateClimbRequest
            {
                Name = "The Slab",
                Discipline = Discipline.Boulder,
                GradeSystem = GradeSystem.VScale,
                GradeRaw = "V3",
                IsProject = true,
            },
        }));
        return (session.Id, entry);
    }

    private async Task<List<Media>> SavedMediaAsync()
    {
        using var db = _testDb.CreateContext();
        return await db.Media.AsNoTracking().OrderBy(m => m.Id).ToListAsync();
    }

    private async Task MakeOldAsync()
    {
        using var db = _testDb.CreateContext();
        await db.Media.ExecuteUpdateAsync(set => set.SetProperty(m => m.CreatedAt, DateTime.UtcNow.AddDays(-2)));
    }

    [Fact]
    public async Task SessionPhoto_IsStoredUnderAServerMadeNameAndShownInItsClimbAndTimeline()
    {
        var userId = await AddUserAsync("alice");
        var (sessionId, entry) = await AddSessionAsync(userId);

        var added = await SessionsAsync(s => s.AddPhotoAsync(userId, sessionId, TestMedia.Upload(entry.Id)));

        Assert.Equal(BlockType.Photo, added.Type);
        var media = Assert.Single(await SavedMediaAsync());
        Assert.Matches($"^users/{userId}/[0-9a-f]{{32}}\\.webp$", media.StorageKey);
        Assert.Equal([media.StorageKey, media.ThumbnailKey], _media.Storage.Files.Keys.Order().Reverse());
        Assert.Equal(4, media.Bytes);

        var session = await SessionsAsync(s => s.GetSessionAsync(userId, sessionId));
        Assert.Equal($"/files/{media.StorageKey}", Assert.Single(session.Climbs).Blocks[^1].Photo!.Url);
        var timeline = await ClimbsAsync(s => s.GetTimelineAsync(userId, entry.Climb.Id));
        Assert.Equal($"/files/{media.ThumbnailKey}", Assert.Single(timeline.Entries).Blocks[^1].Photo!.ThumbnailUrl);
        Assert.Empty(timeline.Photos);
    }

    [Fact]
    public async Task SessionPhoto_CanBeCaptionedAndMoved()
    {
        var userId = await AddUserAsync("alice");
        var (sessionId, entry) = await AddSessionAsync(userId);
        var added = await SessionsAsync(s => s.AddPhotoAsync(userId, sessionId, TestMedia.Upload()));

        var moved = await SessionsAsync(s => s.UpdateBlockAsync(
            userId, added.Id, new SaveBlockRequest { SessionClimbId = entry.Id, Text = "The crux" }));

        Assert.Equal((entry.Id, "The crux", added.Photo!.Id), (moved.SessionClimbId, moved.Text, moved.Photo!.Id));
    }

    [Fact]
    public async Task ClimbPhoto_IsOnTheTimelineUntilDeleted()
    {
        var userId = await AddUserAsync("alice");
        var climbId = (await AddSessionAsync(userId)).Entry.Climb.Id;

        var photo = await ClimbsAsync(s => s.AddPhotoAsync(userId, climbId, TestMedia.Upload()));
        Assert.Equal(photo.Id, Assert.Single((await ClimbsAsync(s => s.GetTimelineAsync(userId, climbId))).Photos).Id);

        using (var db = _testDb.CreateContext())
        {
            await _media.CreateClimbService(db).DeletePhotoAsync(userId, climbId, photo.Id);
        }

        Assert.Empty((await ClimbsAsync(s => s.GetTimelineAsync(userId, climbId))).Photos);
    }

    [Fact]
    public async Task WrongOwnerSessionOrClimb_IsNotFoundAndStoresNothing()
    {
        var alice = await AddUserAsync("alice");
        var bob = await AddUserAsync("bob");
        var (sessionId, entry) = await AddSessionAsync(alice);
        var (otherSessionId, otherEntry) = await AddSessionAsync(alice);

        await Assert.ThrowsAsync<NotFoundException>(
            () => SessionsAsync(s => s.AddPhotoAsync(bob, sessionId, TestMedia.Upload())));
        await Assert.ThrowsAsync<NotFoundException>(
            () => ClimbsAsync(s => s.AddPhotoAsync(bob, entry.Climb.Id, TestMedia.Upload())));
        // Alice's own climb, but in her other session.
        await Assert.ThrowsAsync<NotFoundException>(
            () => SessionsAsync(s => s.AddPhotoAsync(alice, sessionId, TestMedia.Upload(otherEntry.Id))));
        Assert.Empty(_media.Storage.Files);

        var photo = await ClimbsAsync(s => s.AddPhotoAsync(alice, entry.Climb.Id, TestMedia.Upload()));
        foreach (var (userId, climbId) in new[] { (bob, entry.Climb.Id), (alice, otherEntry.Climb.Id) })
        {
            using var db = _testDb.CreateContext();
            await Assert.ThrowsAsync<NotFoundException>(
                () => _media.CreateClimbService(db).DeletePhotoAsync(userId, climbId, photo.Id));
        }
    }

    [Fact]
    public async Task OversizedFile_IsRefused()
    {
        var userId = await AddUserAsync("alice");
        var (sessionId, _) = await AddSessionAsync(userId);
        var request = TestMedia.Upload();
        request.File = TestMedia.File(ValidationRules.PhotoUploadMaxBytes + 1);

        await Assert.ThrowsAsync<InvalidPhotoException>(
            () => SessionsAsync(s => s.AddPhotoAsync(userId, sessionId, request)));
    }

    [Fact]
    public async Task RepeatedUpload_ReturnsTheSamePhotoEvenAfterItWasMoved()
    {
        var userId = await AddUserAsync("alice");
        var (sessionId, entry) = await AddSessionAsync(userId);
        var uploadId = Guid.NewGuid();
        var first = await SessionsAsync(s => s.AddPhotoAsync(userId, sessionId, TestMedia.Upload(null, uploadId)));
        await SessionsAsync(s => s.UpdateBlockAsync(
            userId, first.Id, new SaveBlockRequest { SessionClimbId = entry.Id, Text = "" }));

        var second = await SessionsAsync(s => s.AddPhotoAsync(userId, sessionId, TestMedia.Upload(null, uploadId)));

        Assert.Equal((first.Id, entry.Id), (second.Id, second.SessionClimbId));
        Assert.Single(await SavedMediaAsync());
    }

    [Fact]
    public async Task RepeatedUpload_SomewhereElse_IsRefused()
    {
        var userId = await AddUserAsync("alice");
        var (sessionId, entry) = await AddSessionAsync(userId);
        var (otherSessionId, _) = await AddSessionAsync(userId);
        var upload = TestMedia.Upload();
        await SessionsAsync(s => s.AddPhotoAsync(userId, sessionId, upload));

        await Assert.ThrowsAsync<UploadIdReusedException>(
            () => SessionsAsync(s => s.AddPhotoAsync(userId, otherSessionId, upload)));
        await Assert.ThrowsAsync<UploadIdReusedException>(
            () => ClimbsAsync(s => s.AddPhotoAsync(userId, entry.Climb.Id, upload)));
    }

    [Fact]
    public async Task RepeatedUpload_AfterTheFilesFailedToSave_StoresThemAndAddsThePhoto()
    {
        var userId = await AddUserAsync("alice");
        var (sessionId, _) = await AddSessionAsync(userId);
        var upload = TestMedia.Upload();
        _media.Storage.BeforeSave = _ => throw new IOException("Disk full");
        await Assert.ThrowsAsync<IOException>(() => SessionsAsync(s => s.AddPhotoAsync(userId, sessionId, upload)));

        _media.Storage.BeforeSave = _ => Task.CompletedTask;
        var added = await SessionsAsync(s => s.AddPhotoAsync(userId, sessionId, upload));

        var media = Assert.Single(await SavedMediaAsync());
        Assert.Equal(media.Id, added.Photo!.Id);
        Assert.Contains(media.StorageKey, _media.Storage.Files.Keys);
        Assert.Contains(media.ThumbnailKey, _media.Storage.Files.Keys);
    }

    // Runs a whole second request at a moment when the first has checked but not yet written.
    [Theory]
    [InlineData(true)] // before the first adds the photo's row
    [InlineData(false)] // before the first attaches it
    public async Task OverlappingUploads_BothReturnTheOnePhoto(bool beforeRow)
    {
        var userId = await AddUserAsync("alice");
        var (sessionId, entry) = await AddSessionAsync(userId);
        var uploadId = Guid.NewGuid();
        var climbUploadId = Guid.NewGuid();
        Task<BlockResponse> AddToSession() =>
            SessionsAsync(s => s.AddPhotoAsync(userId, sessionId, TestMedia.Upload(null, uploadId)));
        Task<PhotoResponse> AddToClimb() =>
            ClimbsAsync(s => s.AddPhotoAsync(userId, entry.Climb.Id, TestMedia.Upload(null, climbUploadId)));

        async Task<(T First, T Second)> Overlap<T>(Func<Task<T>> add)
        {
            T? second = default;
            async Task RunSecondOnce()
            {
                _media.Processor.BeforeProcess = () => Task.CompletedTask;
                _media.Storage.BeforeSave = _ => Task.CompletedTask;
                second = await add();
            }

            if (beforeRow)
            {
                _media.Processor.BeforeProcess = RunSecondOnce;
            }
            else
            {
                _media.Storage.BeforeSave = _ => RunSecondOnce();
            }

            return (await add(), second!);
        }

        var blocks = await Overlap(AddToSession);
        var photos = await Overlap(AddToClimb);

        Assert.Equal(blocks.First.Id, blocks.Second.Id);
        Assert.Equal(photos.First.Id, photos.Second.Id);
        Assert.Equal(2, (await SavedMediaAsync()).Count);
        var session = await SessionsAsync(s => s.GetSessionAsync(userId, sessionId));
        Assert.Single(session.Blocks, b => b.Type == BlockType.Photo);
    }

    [Fact]
    public async Task ThirdClimbPhoto_IsRefused_ButARetryOfAStoredOneIsNot()
    {
        var userId = await AddUserAsync("alice");
        var (_, entry) = await AddSessionAsync(userId);
        var upload = TestMedia.Upload();
        var first = await ClimbsAsync(s => s.AddPhotoAsync(userId, entry.Climb.Id, upload));
        await ClimbsAsync(s => s.AddPhotoAsync(userId, entry.Climb.Id, TestMedia.Upload()));

        await Assert.ThrowsAsync<ClimbPhotoLimitException>(
            () => ClimbsAsync(s => s.AddPhotoAsync(userId, entry.Climb.Id, TestMedia.Upload())));
        var retried = await ClimbsAsync(s => s.AddPhotoAsync(userId, entry.Climb.Id, upload));

        Assert.Equal(first.Id, retried.Id);
        Assert.Equal(2, (await SavedMediaAsync()).Count);
    }

    [Fact]
    public async Task ClimbWithPhotos_CannotBeDeletedByTheDatabase()
    {
        var userId = await AddUserAsync("alice");
        using var db = _testDb.CreateContext();
        var climb = new Climb { UserId = userId, Name = "X" };
        db.Climbs.Add(climb);
        await db.SaveChangesAsync();
        await ClimbsAsync(s => s.AddPhotoAsync(userId, climb.Id, TestMedia.Upload()));

        await Assert.ThrowsAsync<PostgresException>(() => db.Climbs.Where(c => c.Id == climb.Id).ExecuteDeleteAsync());
    }

    private async Task DeleteProjectAsync(int userId, int climbId)
    {
        using var db = _testDb.CreateContext();
        await _media.CreateClimbService(db).DeleteProjectAsync(userId, climbId);
    }

    [Fact]
    public async Task DeleteProject_InNoSession_DeletesTheClimbAndDetachesItsPhotos()
    {
        var userId = await AddUserAsync("alice");
        var climb = await ClimbsAsync(s => s.CreateClimbAsync(userId, new CreateClimbRequest
        {
            Name = "Unused",
            Discipline = Discipline.Boulder,
            GradeSystem = GradeSystem.VScale,
            GradeRaw = "V3",
            IsProject = true,
        }));
        await ClimbsAsync(s => s.AddPhotoAsync(userId, climb.Id, TestMedia.Upload()));

        await DeleteProjectAsync(userId, climb.Id);

        Assert.Empty(await ClimbsAsync(s => s.GetClimbsAsync(userId, null, null)));
        Assert.Null(Assert.Single(await SavedMediaAsync()).ClimbId);
    }

    private async Task DeleteClimbAsync(int userId, int climbId)
    {
        using var db = _testDb.CreateContext();
        await _media.CreateClimbService(db).DeleteClimbAsync(userId, climbId);
    }

    [Fact]
    public async Task DeleteClimb_OnlyOnceItIsInNoSession_AndDetachesItsPhotos()
    {
        var alice = await AddUserAsync("alice");
        var bob = await AddUserAsync("bob");
        var (_, entry) = await AddSessionAsync(alice);
        var climbId = entry.Climb.Id;
        await ClimbsAsync(s => s.AddPhotoAsync(alice, climbId, TestMedia.Upload()));

        await Assert.ThrowsAsync<ClimbInSessionException>(() => DeleteClimbAsync(alice, climbId));
        Assert.Equal(climbId, Assert.Single(await SavedMediaAsync()).ClimbId);

        using (var db = _testDb.CreateContext())
        {
            await _media.CreateSessionService(db).DeleteSessionClimbAsync(alice, entry.Id);
        }

        await Assert.ThrowsAsync<NotFoundException>(() => DeleteClimbAsync(bob, climbId));
        await DeleteClimbAsync(alice, climbId);

        Assert.Empty(await ClimbsAsync(s => s.GetClimbsAsync(alice, null, null)));
        Assert.Null(Assert.Single(await SavedMediaAsync()).ClimbId);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task DeleteProject_InASession_KeepsTheClimbWithItsNotesAndPhotos(bool sent)
    {
        var userId = await AddUserAsync("alice");
        var (sessionId, entry) = await AddSessionAsync(userId);
        var climbId = entry.Climb.Id;
        await SessionsAsync(s => s.UpdateSessionClimbAsync(
            userId, entry.Id, new UpdateSessionClimbRequest { Attempts = 1, Sent = sent }));
        await SessionsAsync(s => s.AddPhotoAsync(userId, sessionId, TestMedia.Upload(entry.Id)));
        await ClimbsAsync(s => s.AddPhotoAsync(userId, climbId, TestMedia.Upload()));

        await DeleteProjectAsync(userId, climbId);

        var timeline = await ClimbsAsync(s => s.GetTimelineAsync(userId, climbId));
        Assert.Equal((false, null), (timeline.Climb.IsProject, timeline.Climb.ProjectStatus));
        Assert.Single(timeline.Photos);
        Assert.NotNull(Assert.Single(timeline.Entries).Blocks[^1].Photo);
        Assert.Equal(sent ? 1 : 0, (await ClimbsAsync(s => s.GetLogbookAsync(userId))).Count);
        await Assert.ThrowsAsync<NotAProjectException>(() => DeleteProjectAsync(userId, climbId));
    }

    [Fact]
    public async Task DeleteProject_OfAnotherUser_IsNotFound()
    {
        var alice = await AddUserAsync("alice");
        var bob = await AddUserAsync("bob");
        var climbId = (await AddSessionAsync(alice)).Entry.Climb.Id;

        await Assert.ThrowsAsync<NotFoundException>(() => DeleteProjectAsync(bob, climbId));
    }

    [Fact]
    public async Task Cleanup_DeletesOnlyOldPhotosThatNothingUses()
    {
        var userId = await AddUserAsync("alice");
        var (sessionId, entry) = await AddSessionAsync(userId);
        var inNotes = await SessionsAsync(s => s.AddPhotoAsync(userId, sessionId, TestMedia.Upload()));
        var onClimb = await ClimbsAsync(s => s.AddPhotoAsync(userId, entry.Climb.Id, TestMedia.Upload()));
        var removed = await SessionsAsync(s => s.AddPhotoAsync(userId, sessionId, TestMedia.Upload(entry.Id)));
        using (var db = _testDb.CreateContext())
        {
            await _media.CreateSessionService(db).DeleteSessionClimbAsync(userId, entry.Id);
        }

        await CleanUpAsync();
        Assert.Equal(3, (await SavedMediaAsync()).Count); // too recent

        await MakeOldAsync();
        await CleanUpAsync();

        Assert.Equal([inNotes.Photo!.Id, onClimb.Id], (await SavedMediaAsync()).Select(m => m.Id));
        Assert.Equal(4, _media.Storage.Files.Count);
    }

    [Theory]
    [InlineData(typeof(IOException))]
    [InlineData(typeof(TaskCanceledException))] // what HttpClient throws when a request times out
    public async Task Cleanup_KeepsAPhotoWhoseFilesCannotBeDeletedAndCarriesOn(Type failure)
    {
        var userId = await AddUserAsync("alice");
        var (sessionId, _) = await AddSessionAsync(userId);
        foreach (var _ in Enumerable.Range(0, 2))
        {
            var added = await SessionsAsync(s => s.AddPhotoAsync(userId, sessionId, TestMedia.Upload()));
            using var db = _testDb.CreateContext();
            await _media.CreateSessionService(db).DeleteBlockAsync(userId, added.Id);
        }

        await MakeOldAsync();
        var stuck = (await SavedMediaAsync())[0];
        _media.Storage.BeforeDelete = key =>
        {
            if (key == stuck.StorageKey)
            {
                throw (Exception)Activator.CreateInstance(failure)!;
            }
        };
        await CleanUpAsync();
        Assert.Equal(stuck.Id, Assert.Single(await SavedMediaAsync()).Id);

        // Next time it works, even though the files are already gone.
        _media.Storage.BeforeDelete = _ => { };
        _media.Storage.Files.Clear();
        await CleanUpAsync();
        Assert.Empty(await SavedMediaAsync());
    }

    [Fact]
    public async Task Cleanup_KeepsAPhotoAttachedWhileItWasRunning()
    {
        var userId = await AddUserAsync("alice");
        var climbId = (await AddSessionAsync(userId)).Entry.Climb.Id;
        var late = TestMedia.Upload();
        _media.Storage.BeforeSave = _ => throw new IOException("Disk full");
        foreach (var upload in new[] { TestMedia.Upload(), late })
        {
            await Assert.ThrowsAsync<IOException>(() => ClimbsAsync(s => s.AddPhotoAsync(userId, climbId, upload)));
        }

        _media.Storage.BeforeSave = _ => Task.CompletedTask;
        await MakeOldAsync();

        // The second upload is retried while the first one's leftovers are being deleted.
        _media.Storage.BeforeDelete = _ =>
        {
            _media.Storage.BeforeDelete = _ => { };
            ClimbsAsync(s => s.AddPhotoAsync(userId, climbId, late)).GetAwaiter().GetResult();
        };
        await CleanUpAsync();

        Assert.Equal(climbId, Assert.Single(await SavedMediaAsync()).ClimbId);
        Assert.Equal(2, _media.Storage.Files.Count);
    }
}
