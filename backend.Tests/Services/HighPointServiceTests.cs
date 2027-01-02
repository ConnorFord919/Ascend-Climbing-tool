using Ascend.Api.Dtos.BetaMaps;
using Ascend.Api.Dtos.Climbs;
using Ascend.Api.Dtos.HighPoints;
using Ascend.Api.Dtos.Sessions;
using Ascend.Api.Exceptions;
using Ascend.Api.Models;
using Ascend.Api.Services;
using Ascend.Api.Tests.Fakes;
using Ascend.Api.Validation;
using Microsoft.EntityFrameworkCore;

namespace Ascend.Api.Tests.Services;

// Setting a project's highpoint, and which one each session shows as sessions and nodes come and go.
public sealed class HighPointServiceTests : IDisposable
{
    private static readonly Guid First = Guid.NewGuid();
    private static readonly Guid Second = Guid.NewGuid();

    private readonly TestDb _testDb = new();
    private readonly TestMedia _media = new();

    public void Dispose() => _testDb.Dispose();

    // Each call gets its own context, like separate requests.
    private async Task<T> HighPointsAsync<T>(Func<HighPointService, Task<T>> call)
    {
        using var db = _testDb.CreateContext();
        return await call(_media.CreateHighPointService(db));
    }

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

    private async Task<int> AddUserAsync(string username)
    {
        using var db = _testDb.CreateContext();
        var user = TestUser.Create(username);
        db.Users.Add(user);
        await db.SaveChangesAsync();
        return user.Id;
    }

    private async Task<int> AddClimbAsync(int userId, bool isProject = true) =>
        (await ClimbsAsync(s => s.CreateClimbAsync(userId, new CreateClimbRequest
        {
            Name = "The Slab",
            Discipline = Discipline.Boulder,
            GradeSystem = GradeSystem.VScale,
            GradeRaw = "V3",
            IsProject = isProject,
        }))).Id;

    // A session in December with the climb in it.
    private async Task<(int Id, int SessionClimbId)> AddSessionAsync(int userId, int climbId, int day)
    {
        var session = await SessionsAsync(s => s.CreateSessionAsync(
            userId, new SaveSessionRequest { Date = new DateOnly(2026, 12, day) }));
        var entry = await SessionsAsync(
            s => s.AddClimbAsync(userId, session.Id, new AddSessionClimbRequest { ClimbId = climbId }));
        return (session.Id, entry.Id);
    }

    private async Task DeleteSessionAsync(int userId, int sessionId)
    {
        using var db = _testDb.CreateContext();
        await _media.CreateSessionService(db).DeleteSessionAsync(userId, sessionId);
    }

    // Draws the given nodes on a photo of the climb, replacing the current map.
    private async Task DrawAsync(int userId, int climbId, params Guid[] nodeIds)
    {
        using var db = _testDb.CreateContext();
        var service = _media.CreateBetaMapService(db);
        var current = await service.GetBetaMapAsync(userId, climbId, null);
        var photoId = current.Photos.Count > 0
            ? current.Photos[0].Id
            : (await ClimbsAsync(s => s.AddPhotoAsync(userId, climbId, TestMedia.Upload()))).Id;
        await service.SaveBetaMapAsync(userId, climbId, null, new SaveBetaMapRequest
        {
            Revision = current.Revision,
            Nodes = [.. nodeIds.Select(id => new SaveBetaMapNodeRequest { Id = id, PhotoId = photoId, X = 0.5, Y = 0.5 })],
        });
    }

    // A project with a session on the 10th, where its map was drawn.
    private async Task<(int UserId, int ClimbId, int SessionId)> AddMappedProjectAsync()
    {
        var userId = await AddUserAsync("alice");
        var climbId = await AddClimbAsync(userId);
        var session = await AddSessionAsync(userId, climbId, 10);
        await DrawAsync(userId, climbId, First, Second);
        return (userId, climbId, session.Id);
    }

    // `current` is the highpoint the user was looking at.
    private Task<HighPointResponse> MarkAsync(
        int userId, int climbId, int sessionId, Guid? nodeId, HighPointResponse? current = null) =>
        HighPointsAsync(s => s.MarkAsync(userId, climbId, sessionId, new MarkHighPointRequest
        {
            NodeId = nodeId,
            CurrentNodeId = current?.NodeId,
            CurrentPhotoIds = (current?.Photos ?? []).Select(p => p.Id).ToList(),
            TextRevision = current?.TextRevision ?? 0,
        }));

    private Task<HighPointResponse> SaveNoteAsync(
        int userId, int climbId, int sessionId, string note, int textRevision = 0) =>
        HighPointsAsync(s => s.SaveNoteAsync(
            userId, climbId, sessionId, new SaveHighPointNoteRequest { Note = note, TextRevision = textRevision }));

    private Task<HighPointResponse> AddPhotoAsync(int userId, int climbId, int sessionId, Guid? uploadId = null) =>
        HighPointsAsync(s => s.AddPhotoAsync(userId, climbId, sessionId, TestMedia.Upload(uploadId: uploadId)));

    private async Task<HighPointResponse?> GetAsync(int userId, int climbId, int sessionId)
    {
        using var db = _testDb.CreateContext();
        return (await _media.CreateBetaMapService(db).GetBetaMapAsync(userId, climbId, sessionId)).HighPoint;
    }

    private async Task<string?> ShownNoteAsync(int userId, int climbId, int sessionId) =>
        (await GetAsync(userId, climbId, sessionId))?.Note;

    [Fact]
    public async Task HighPoint_CarriesOverToANewSession_AndMovingItThereStartsFreshButLeavesTheOlderOne()
    {
        var (userId, climbId, older) = await AddMappedProjectAsync();
        Assert.Null(await GetAsync(userId, climbId, older));
        await MarkAsync(userId, climbId, older, First);
        await SaveNoteAsync(userId, climbId, older, "Slipped here");
        var photo = (await AddPhotoAsync(userId, climbId, older)).Photos.Single();
        var latest = (await AddSessionAsync(userId, climbId, 20)).Id;

        var carriedOver = await GetAsync(userId, climbId, latest);
        Assert.Equal((First, "Slipped here", photo.Id), (carriedOver!.NodeId, carriedOver.Note, carriedOver.Photos.Single().Id));

        var moved = await MarkAsync(userId, climbId, latest, Second, carriedOver);

        Assert.Equal((Second, ""), (moved.NodeId, moved.Note));
        Assert.Empty(moved.Photos);
        Assert.Equivalent(moved, await GetAsync(userId, climbId, latest));
        var before = await GetAsync(userId, climbId, older);
        Assert.Equal((First, "Slipped here", photo.Id), (before!.NodeId, before.Note, before.Photos.Single().Id));
    }

    [Fact]
    public async Task EditingACarriedOverNoteOrPhoto_KeepsTheRestAndLeavesTheOlderSession()
    {
        var (userId, climbId, older) = await AddMappedProjectAsync();
        await MarkAsync(userId, climbId, older, First);
        await SaveNoteAsync(userId, climbId, older, "Slipped here");
        await AddPhotoAsync(userId, climbId, older);
        var latest = (await AddSessionAsync(userId, climbId, 20)).Id;
        var shown = await GetAsync(userId, climbId, latest);

        await SaveNoteAsync(userId, climbId, latest, "Nearly held it", shown!.TextRevision);
        var photoId = shown.Photos.Single().Id;
        var notDeleted = await HighPointsAsync(s => s.DeletePhotoAsync(userId, climbId, latest, photoId + 1));
        Assert.Equal(photoId, notDeleted.Photos.Single().Id); // that isn't the photo it has
        await HighPointsAsync(s => s.DeletePhotoAsync(userId, climbId, latest, photoId));

        var after = await GetAsync(userId, climbId, latest);
        Assert.Equal((First, "Nearly held it"), (after!.NodeId, after.Note));
        Assert.Empty(after.Photos);
        var before = await GetAsync(userId, climbId, older);
        Assert.Equal("Slipped here", before!.Note);
        Assert.Single(before.Photos);
    }

    [Fact]
    public async Task WithoutABetaMap_ANoteAndPhotoAreEnough()
    {
        var userId = await AddUserAsync("alice");
        var climbId = await AddClimbAsync(userId);
        var session = (await AddSessionAsync(userId, climbId, 10)).Id;

        await SaveNoteAsync(userId, climbId, session, "Last move");
        await AddPhotoAsync(userId, climbId, session);

        var saved = await GetAsync(userId, climbId, session);
        Assert.Null(saved!.NodeId);
        Assert.Equal("Last move", saved.Note);
        Assert.Single(saved.Photos);
    }

    [Fact]
    public async Task MarkingWhenNoneIsMarked_AndRemovingTheMark_KeepTheNoteAndPhoto()
    {
        var (userId, climbId, session) = await AddMappedProjectAsync();
        await SaveNoteAsync(userId, climbId, session, "Last move");
        await AddPhotoAsync(userId, climbId, session);

        var marked = await MarkAsync(userId, climbId, session, First);
        Assert.Equal((First, "Last move"), (marked.NodeId, marked.Note));
        Assert.Single(marked.Photos);

        var unmarked = await MarkAsync(userId, climbId, session, null);
        Assert.Null(unmarked.NodeId);
        Assert.Equal("Last move", unmarked.Note);
        Assert.Single(unmarked.Photos);
    }

    [Fact]
    public async Task DeletingTheMarkedNode_RemovesOnlyTheCurrentMark_AndTheNextMarkKeepsTheNote()
    {
        var (userId, climbId, older) = await AddMappedProjectAsync();
        await MarkAsync(userId, climbId, older, First);
        await SaveNoteAsync(userId, climbId, older, "Slipped here");
        var latest = (await AddSessionAsync(userId, climbId, 20)).Id;

        await DrawAsync(userId, climbId, Second);

        var shown = await GetAsync(userId, climbId, latest);
        Assert.Null(shown!.NodeId);
        Assert.Equal("Slipped here", shown.Note);
        Assert.Equal(First, (await GetAsync(userId, climbId, older))!.NodeId);

        var marked = await MarkAsync(userId, climbId, latest, Second);
        Assert.Equal((Second, "Slipped here"), (marked.NodeId, marked.Note));
    }

    // The project is unsent, and its map is handed on along with the highpoint.
    [Fact]
    public async Task DeletingTheSessionItWasSetIn_LeavesItToTheLatestOneShowingIt()
    {
        var (userId, climbId, deleted) = await AddMappedProjectAsync();
        await MarkAsync(userId, climbId, deleted, First);
        await SaveNoteAsync(userId, climbId, deleted, "Slipped here");
        await AddPhotoAsync(userId, climbId, deleted);
        var latest = (await AddSessionAsync(userId, climbId, 20)).Id;
        var before = await GetAsync(userId, climbId, latest);

        await DeleteSessionAsync(userId, deleted);

        Assert.Equal(First, before!.NodeId);
        Assert.Equivalent(before, await GetAsync(userId, climbId, latest));
        using var db = _testDb.CreateContext();
        Assert.Equal(latest, (await db.HighPoints.Include(h => h.SessionClimb).SingleAsync()).SessionClimb.SessionId);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task RemovingASession_HandsItsHighPointToALaterOneShowingIt(bool deleteWholeSession)
    {
        var userId = await AddUserAsync("alice");
        var climbId = await AddClimbAsync(userId);
        var removed = await AddSessionAsync(userId, climbId, 10);
        await SaveNoteAsync(userId, climbId, removed.Id, "Crux");
        var next = (await AddSessionAsync(userId, climbId, 15)).Id;
        var latest = (await AddSessionAsync(userId, climbId, 20)).Id;
        await SaveNoteAsync(userId, climbId, latest, "Last move", 1);

        if (deleteWholeSession)
        {
            await DeleteSessionAsync(userId, removed.Id);
        }
        else
        {
            using var db = _testDb.CreateContext();
            await _media.CreateSessionService(db).DeleteSessionClimbAsync(userId, removed.SessionClimbId);
        }

        Assert.Equal("Crux", await ShownNoteAsync(userId, climbId, next));
        Assert.Equal("Last move", await ShownNoteAsync(userId, climbId, latest));
    }

    [Fact]
    public async Task DeletingTheLatestSession_GoesBackToThePreviousHighPoint()
    {
        var userId = await AddUserAsync("alice");
        var climbId = await AddClimbAsync(userId);
        var first = (await AddSessionAsync(userId, climbId, 10)).Id;
        await SaveNoteAsync(userId, climbId, first, "Crux");
        var latest = (await AddSessionAsync(userId, climbId, 20)).Id;
        await SaveNoteAsync(userId, climbId, latest, "Last move", 1);

        await DeleteSessionAsync(userId, latest);

        Assert.Equal("Crux", await ShownNoteAsync(userId, climbId, first));
        await SaveNoteAsync(userId, climbId, first, "Past the crux", 1);
        Assert.Equal("Past the crux", await ShownNoteAsync(userId, climbId, first));
    }

    [Fact]
    public async Task AnOldSession_CanChangeItWithoutTouchingEarlierOnesOrLaterOnesWithTheirOwn()
    {
        var (userId, climbId, earliest) = await AddMappedProjectAsync();
        await SaveNoteAsync(userId, climbId, earliest, "Slipped here");
        var latest = (await AddSessionAsync(userId, climbId, 25)).Id;
        await SaveNoteAsync(userId, climbId, latest, "Last move", 1);
        var old = (await AddSessionAsync(userId, climbId, 15)).Id;
        var after = (await AddSessionAsync(userId, climbId, 20)).Id;

        await MarkAsync(userId, climbId, old, First);
        await SaveNoteAsync(userId, climbId, old, "Nearly held it", 1);
        await AddPhotoAsync(userId, climbId, old);

        var changed = await GetAsync(userId, climbId, old);
        Assert.Equal((First, "Nearly held it"), (changed!.NodeId, changed.Note));
        Assert.Single(changed.Photos);
        Assert.Equivalent(changed, await GetAsync(userId, climbId, after)); // it has none of its own
        foreach (var (sessionId, note) in new[] { (earliest, "Slipped here"), (latest, "Last move") })
        {
            var other = await GetAsync(userId, climbId, sessionId);
            Assert.Equal((null, note), (other!.NodeId, other.Note));
            Assert.Empty(other.Photos);
        }
    }

    // Its map may have other nodes than the current one.
    [Fact]
    public async Task AnOldSession_CanOnlyBeMarkedOnItsOwnMapsNodes()
    {
        var (userId, climbId, old) = await AddMappedProjectAsync();
        await AddSessionAsync(userId, climbId, 20);
        var added = Guid.NewGuid();
        await DrawAsync(userId, climbId, Second, added); // in the latest session

        Assert.Equal(First, (await MarkAsync(userId, climbId, old, First)).NodeId);
        await Assert.ThrowsAsync<NotFoundException>(() => MarkAsync(userId, climbId, old, added));
    }

    [Fact]
    public async Task AClimbThatIsntAProject_HasNone()
    {
        var userId = await AddUserAsync("alice");
        var warmUpId = await AddClimbAsync(userId, isProject: false);
        var warmUpSession = (await AddSessionAsync(userId, warmUpId, 10)).Id;

        await Assert.ThrowsAsync<NotAProjectException>(() => SaveNoteAsync(userId, warmUpId, warmUpSession, "X"));
        await Assert.ThrowsAsync<NotAProjectException>(() => GetAsync(userId, warmUpId, warmUpSession));

        using var db = _testDb.CreateContext();
        Assert.Empty(await db.HighPoints.ToListAsync());
    }

    [Fact]
    public async Task AnotherUsersClimbSessionOrNode_IsNotFound()
    {
        var (alice, climbId, session) = await AddMappedProjectAsync();
        var bob = await AddUserAsync("bob");
        var bobsClimbId = await AddClimbAsync(bob);
        var bobsSession = (await AddSessionAsync(bob, bobsClimbId, 10)).Id;

        await Assert.ThrowsAsync<NotFoundException>(() => SaveNoteAsync(bob, climbId, session, "Mine"));
        await Assert.ThrowsAsync<NotFoundException>(() => SaveNoteAsync(bob, bobsClimbId, session, "Mine"));
        await Assert.ThrowsAsync<NotFoundException>(() => MarkAsync(bob, bobsClimbId, bobsSession, First));
        Assert.Null(await GetAsync(alice, climbId, session));
    }

    [Fact]
    public async Task StaleNote_IsAConflictThatWritesNothing_ButARepeatedOneIsNot()
    {
        var (userId, climbId, session) = await AddMappedProjectAsync();
        var saved = await SaveNoteAsync(userId, climbId, session, "Crux");

        await Assert.ThrowsAsync<HighPointConflictException>(() => SaveNoteAsync(userId, climbId, session, "Mine"));
        var repeated = await SaveNoteAsync(userId, climbId, session, "Crux");

        Assert.Equal(("Crux", saved.TextRevision), (repeated.Note, repeated.TextRevision));
        // Moving the mark clears the note, so text based on the old one is stale too.
        var marked = await MarkAsync(userId, climbId, session, First);
        await MarkAsync(userId, climbId, session, Second, marked);
        await Assert.ThrowsAsync<HighPointConflictException>(
            () => SaveNoteAsync(userId, climbId, session, "Crux, again", saved.TextRevision));
        Assert.Equal("", await ShownNoteAsync(userId, climbId, session));
    }

    // Moving the mark clears the note and photo, so it must be based on the ones that are there.
    [Fact]
    public async Task MovingTheMark_AfterAChangeElsewhere_IsAConflictThatClearsNothing()
    {
        var (userId, climbId, session) = await AddMappedProjectAsync();
        var marked = await MarkAsync(userId, climbId, session, First);
        var withNote = await SaveNoteAsync(userId, climbId, session, "Slipped here");
        var current = await AddPhotoAsync(userId, climbId, session);
        var otherNode = new HighPointResponse
        {
            NodeId = Second, TextRevision = current.TextRevision, Photos = current.Photos,
        };

        foreach (var stale in new[] { marked, withNote, otherNode })
        {
            await Assert.ThrowsAsync<HighPointConflictException>(
                () => MarkAsync(userId, climbId, session, Second, stale));
        }

        Assert.Equivalent(current, await GetAsync(userId, climbId, session));

        await MarkAsync(userId, climbId, session, Second, current);
        // Repeated, as if the first answer got lost.
        var repeated = await MarkAsync(userId, climbId, session, Second, current);
        Assert.Equal((Second, ""), (repeated.NodeId, repeated.Note));
    }

    // Saves a whole note at the moment when the mark has been checked but not yet written.
    [Fact]
    public async Task OverlappingFirstChanges_AreBothKept()
    {
        var (userId, climbId, session) = await AddMappedProjectAsync();
        using var db = _testDb.CreateContext();
        var hasSavedNote = false;
        // The event can't be awaited. Task.Run, because blocking on xUnit's threads could deadlock.
        db.SavingChanges += (_, _) =>
        {
            if (!hasSavedNote)
            {
                hasSavedNote = true;
                Task.Run(() => SaveNoteAsync(userId, climbId, session, "Crux")).GetAwaiter().GetResult();
            }
        };

        await _media.CreateHighPointService(db).MarkAsync(
            userId, climbId, session, new MarkHighPointRequest { NodeId = First, CurrentPhotoIds = [], TextRevision = 0 });

        Assert.True(hasSavedNote);
        var saved = await GetAsync(userId, climbId, session);
        Assert.Equal((First, "Crux"), (saved!.NodeId, saved.Note));
    }

    // Runs `change` with a whole photo upload saved at the moment when it has been checked but
    // not yet written. An upload also saves its file's record, which is too early.
    private async Task WhileAPhotoIsAddedAsync(
        int userId, int climbId, int session, Func<HighPointService, Task<HighPointResponse>> change)
    {
        using var db = _testDb.CreateContext();
        var hasAdded = false;
        db.SavingChanges += (_, _) =>
        {
            if (!hasAdded && db.ChangeTracker.Entries<HighPoint>().Any(e => e.State == EntityState.Modified))
            {
                hasAdded = true;
                Task.Run(() => AddPhotoAsync(userId, climbId, session)).GetAwaiter().GetResult();
            }
        };

        try
        {
            await change(_media.CreateHighPointService(db));
        }
        finally
        {
            Assert.True(hasAdded);
        }
    }

    [Fact]
    public async Task OverlappingPhotos_DontExceedTheLimit()
    {
        var (userId, climbId, session) = await AddMappedProjectAsync();
        await MarkAsync(userId, climbId, session, First);
        for (var count = 1; count < ValidationRules.HighPointMaxPhotos; count++)
        {
            await AddPhotoAsync(userId, climbId, session);
        }

        await Assert.ThrowsAsync<HighPointPhotoLimitException>(() => WhileAPhotoIsAddedAsync(
            userId, climbId, session, s => s.AddPhotoAsync(userId, climbId, session, TestMedia.Upload())));

        var photoCount = (await GetAsync(userId, climbId, session))!.Photos.Count;
        Assert.Equal(ValidationRules.HighPointMaxPhotos, photoCount);
    }

    [Fact]
    public async Task MovingTheMark_WhileAPhotoIsAdded_IsAConflictThatKeepsThePhotoWhereItWas()
    {
        var (userId, climbId, session) = await AddMappedProjectAsync();
        await MarkAsync(userId, climbId, session, First);
        var request = new MarkHighPointRequest
        {
            NodeId = Second, CurrentNodeId = First, CurrentPhotoIds = [], TextRevision = 0,
        };

        await Assert.ThrowsAsync<HighPointConflictException>(() => WhileAPhotoIsAddedAsync(
            userId, climbId, session, s => s.MarkAsync(userId, climbId, session, request)));

        var saved = await GetAsync(userId, climbId, session);
        Assert.Equal(First, saved!.NodeId);
        Assert.Single(saved.Photos);
    }

    [Fact]
    public async Task Photo_RetryIsTheSameOne_ButOneOverTheLimitOrReusedIsRefused()
    {
        var (userId, climbId, session) = await AddMappedProjectAsync();
        var uploadId = Guid.NewGuid();

        var added = await AddPhotoAsync(userId, climbId, session, uploadId);
        var retried = await AddPhotoAsync(userId, climbId, session, uploadId);

        Assert.Equal(added.Photos.Single().Id, retried.Photos.Single().Id);
        for (var count = 1; count < ValidationRules.HighPointMaxPhotos; count++)
        {
            await AddPhotoAsync(userId, climbId, session);
        }

        await Assert.ThrowsAsync<HighPointPhotoLimitException>(() => AddPhotoAsync(userId, climbId, session));
        await Assert.ThrowsAsync<UploadIdReusedException>(
            () => ClimbsAsync(s => s.AddPhotoAsync(userId, climbId, TestMedia.Upload(uploadId: uploadId))));
        await Assert.ThrowsAsync<UploadIdReusedException>(
            () => SessionsAsync(s => s.AddPhotoAsync(userId, session, TestMedia.Upload(uploadId: uploadId))));
        var otherClimbId = await AddClimbAsync(userId);
        var otherSession = (await AddSessionAsync(userId, otherClimbId, 10)).Id;
        await Assert.ThrowsAsync<UploadIdReusedException>(
            () => AddPhotoAsync(userId, otherClimbId, otherSession, uploadId));
    }

    [Fact]
    public async Task Cleanup_KeepsAPhotoUntilNoSessionsHighPointHasIt()
    {
        var userId = await AddUserAsync("alice");
        var climbId = await AddClimbAsync(userId);
        var older = (await AddSessionAsync(userId, climbId, 10)).Id;
        var photoId = (await AddPhotoAsync(userId, climbId, older)).Photos.Single().Id;
        var latest = (await AddSessionAsync(userId, climbId, 20)).Id;
        await HighPointsAsync(s => s.DeletePhotoAsync(userId, climbId, latest, photoId));

        Assert.Equal([photoId], await CleanUpAsync());

        await DeleteSessionAsync(userId, older);
        Assert.Empty(await CleanUpAsync());
    }

    // Runs the cleanup as if every photo were old, and returns the ids of those left.
    private async Task<List<int>> CleanUpAsync()
    {
        using var db = _testDb.CreateContext();
        var longAgo = DateTime.UtcNow.AddDays(-2);
        await db.Media.ExecuteUpdateAsync(m => m.SetProperty(x => x.CreatedAt, longAgo));
        await _media.CreateMediaService(db).DeleteUnusedAsync(CancellationToken.None);
        return await db.Media.OrderBy(m => m.Id).Select(m => m.Id).ToListAsync();
    }

    [Fact]
    public async Task Timeline_ShowsItOnlyWhereItWasSet_WithTheNodeAsItWasThen()
    {
        var (userId, climbId, first) = await AddMappedProjectAsync();
        await MarkAsync(userId, climbId, first, Second);
        await AddSessionAsync(userId, climbId, 15);
        var latest = (await AddSessionAsync(userId, climbId, 20)).Id;
        await DrawAsync(userId, climbId, Second);
        await SaveNoteAsync(userId, climbId, latest, "Last move");

        var entries = (await ClimbsAsync(s => s.GetTimelineAsync(userId, climbId))).Entries;

        Assert.Equal([2, null, 1], entries.Select(e => e.HighPoint?.NodeNumber));
        Assert.Null(entries[1].HighPoint);
        Assert.Equal("Last move", entries[2].HighPoint!.Note);

        // One that is no longer a project hides it, and has it back if made one again.
        using (var db = _testDb.CreateContext())
        {
            await _media.CreateClimbService(db).DeleteProjectAsync(userId, climbId);
        }

        Assert.All((await ClimbsAsync(s => s.GetTimelineAsync(userId, climbId))).Entries, e => Assert.Null(e.HighPoint));
        await ClimbsAsync(s => s.MakeProjectAsync(userId, climbId));
        Assert.Equal("Last move", await ShownNoteAsync(userId, climbId, latest));
    }
}
