using System.Data.Common;
using Ascend.Api.Data;
using Ascend.Api.Dtos.BetaMaps;
using Ascend.Api.Dtos.Climbs;
using Ascend.Api.Dtos.Sessions;
using Ascend.Api.Exceptions;
using Ascend.Api.Models;
using Ascend.Api.Services;
using Ascend.Api.Tests.Fakes;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace Ascend.Api.Tests.Services;

// The versions of a beta map, and what happens to them as sessions and photos come and go.
public sealed class BetaMapServiceTests : IDisposable
{
    private static readonly Guid First = Guid.NewGuid();
    private static readonly Guid Second = Guid.NewGuid();

    private readonly TestDb _testDb = new();
    private readonly TestMedia _media = new();

    public void Dispose() => _testDb.Dispose();

    // Each call gets its own context, like separate requests.
    private async Task<T> MapsAsync<T>(Func<BetaMapService, Task<T>> call)
    {
        using var db = _testDb.CreateContext();
        return await call(_media.CreateBetaMapService(db));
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

    private async Task<int> AddPhotoAsync(int userId, int climbId) =>
        (await ClimbsAsync(s => s.AddPhotoAsync(userId, climbId, TestMedia.Upload()))).Id;

    private async Task<(int ClimbId, int PhotoId)> AddClimbAsync(int userId)
    {
        var climb = await ClimbsAsync(s => s.CreateClimbAsync(userId, new CreateClimbRequest
        {
            Name = "The Slab",
            Discipline = Discipline.Boulder,
            GradeSystem = GradeSystem.VScale,
            GradeRaw = "V3",
            IsProject = true,
        }));
        return (climb.Id, await AddPhotoAsync(userId, climb.Id));
    }

    // A session in December with the climb in it.
    private async Task<(int Id, int SessionClimbId)> AddSessionAsync(int userId, int climbId, int day)
    {
        var session = await SessionsAsync(s => s.CreateSessionAsync(userId, OnDay(day)));
        var entry = await SessionsAsync(
            s => s.AddClimbAsync(userId, session.Id, new AddSessionClimbRequest { ClimbId = climbId }));
        return (session.Id, entry.Id);
    }

    private static SaveSessionRequest OnDay(int day) => new() { Date = new DateOnly(2026, 12, day) };

    private async Task DeleteSessionAsync(int userId, int sessionId)
    {
        using var db = _testDb.CreateContext();
        await _media.CreateSessionService(db).DeleteSessionAsync(userId, sessionId);
    }

    private static SaveBetaMapNodeRequest Node(Guid id, int photoId, double x = 0.5) =>
        new() { Id = id, PhotoId = photoId, X = x, Y = 0.25 };

    private static SaveBetaMapRequest Drawing(int revision, params SaveBetaMapNodeRequest[] nodes) =>
        new() { Revision = revision, Nodes = [.. nodes] };

    private Task<BetaMapResponse> SaveAsync(
        int userId, int climbId, int revision, params SaveBetaMapNodeRequest[] nodes) =>
        MapsAsync(s => s.SaveBetaMapAsync(userId, climbId, Drawing(revision, nodes)));

    private Task<BetaMapResponse> SaveTextAsync(
        int userId, int climbId, Guid nodeId, int textRevision, string title, string notes) =>
        MapsAsync(s => s.SaveNodeTextAsync(userId, climbId, nodeId, new SaveBetaMapNodeTextRequest
        {
            TextRevision = textRevision,
            Title = title,
            Notes = notes,
        }));

    private Task<BetaMapResponse> GetAsync(int userId, int climbId, int? sessionId = null) =>
        MapsAsync(s => s.GetBetaMapAsync(userId, climbId, sessionId));

    // Where the first node is. Tests give each version its own place, to tell them apart.
    private async Task<double?> ShownXAsync(int userId, int climbId, int? sessionId = null) =>
        (await GetAsync(userId, climbId, sessionId)).Nodes.FirstOrDefault()?.X;

    private async Task<int> CountVersionsAsync()
    {
        using var db = _testDb.CreateContext();
        return await db.BetaMapVersions.CountAsync();
    }

    [Fact]
    public async Task FirstEditInANewSession_CopiesTheStartingVersionAndLeavesItAsItWas()
    {
        var userId = await AddUserAsync("alice");
        var (climbId, photoId) = await AddClimbAsync(userId);
        var started = await SaveAsync(userId, climbId, 0, Node(First, photoId, 0.1), Node(Second, photoId, 0.2));
        Assert.Null(started.SavesTo);
        await SaveTextAsync(userId, climbId, First, 0, "Heel hook", "Left foot high");

        // Neither was edited in its own session; the second is the latest.
        var older = await AddSessionAsync(userId, climbId, 10);
        var latest = await AddSessionAsync(userId, climbId, 20);
        var before = await GetAsync(userId, climbId, latest.Id);
        Assert.True(before.IsCurrent);
        Assert.Equal(latest.Id, before.SavesTo!.Id);
        var saved = await SaveAsync(
            userId, climbId, before.Revision, Node(Second, photoId, 0.2), Node(First, photoId, 0.9));

        Assert.Equal([Second, First], saved.Nodes.Select(n => n.Id));
        Assert.Equal(("Heel hook", "Left foot high", 0.9), (saved.Nodes[1].Title, saved.Nodes[1].Notes, saved.Nodes[1].X));
        var shownInOlder = await GetAsync(userId, climbId, older.Id);
        Assert.False(shownInOlder.IsCurrent);
        Assert.Equal([First, Second], shownInOlder.Nodes.Select(n => n.Id));
        Assert.Equal(("Heel hook", 0.1), (shownInOlder.Nodes[0].Title, shownInOlder.Nodes[0].X));
    }

    [Fact]
    public async Task SavingText_InANewSession_AlsoLeavesTheOlderVersionAsItWas()
    {
        var userId = await AddUserAsync("alice");
        var (climbId, photoId) = await AddClimbAsync(userId);
        var older = await AddSessionAsync(userId, climbId, 10);
        await SaveAsync(userId, climbId, 0, Node(First, photoId));
        await SaveTextAsync(userId, climbId, First, 0, "Heel hook", "");
        await AddSessionAsync(userId, climbId, 20);

        await SaveTextAsync(userId, climbId, First, 1, "Toe hook", "");

        Assert.Equal("Toe hook", Assert.Single((await GetAsync(userId, climbId)).Nodes).Title);
        Assert.Equal("Heel hook", Assert.Single((await GetAsync(userId, climbId, older.Id)).Nodes).Title);
    }

    [Fact]
    public async Task OlderSessions_ShowTheirOwnVersionOrTheMostRecentEarlierOne()
    {
        var userId = await AddUserAsync("alice");
        var (climbId, photoId) = await AddClimbAsync(userId);
        var tenth = await AddSessionAsync(userId, climbId, 10);
        await SaveAsync(userId, climbId, 0, Node(First, photoId, 0.1));
        var twentieth = await AddSessionAsync(userId, climbId, 20);
        await SaveAsync(userId, climbId, 1, Node(First, photoId, 0.2));

        // Backdated: one between the two, and one from before there was any map.
        var between = await AddSessionAsync(userId, climbId, 15);
        var before = await AddSessionAsync(userId, climbId, 5);

        Assert.Equal(0.1, await ShownXAsync(userId, climbId, tenth.Id));
        Assert.Equal(0.1, await ShownXAsync(userId, climbId, between.Id));
        Assert.Null(await ShownXAsync(userId, climbId, before.Id));
        Assert.Equal(0.2, await ShownXAsync(userId, climbId, twentieth.Id));
        var current = await GetAsync(userId, climbId);
        Assert.Equal((0.2, twentieth.Id), (current.Nodes[0].X, current.SavesTo!.Id));
    }

    [Fact]
    public async Task ChangingASessionsDate_NeverLosesTheCurrentMap()
    {
        var userId = await AddUserAsync("alice");
        var (climbId, photoId) = await AddClimbAsync(userId);
        var first = await AddSessionAsync(userId, climbId, 10);
        await SaveAsync(userId, climbId, 0, Node(First, photoId, 0.1));
        var moved = await AddSessionAsync(userId, climbId, 20);
        await SaveAsync(userId, climbId, 1, Node(First, photoId, 0.2));

        await SessionsAsync(s => s.UpdateSessionAsync(userId, moved.Id, OnDay(5)));

        var current = await GetAsync(userId, climbId, first.Id);
        Assert.Equal((true, 0.2), (current.IsCurrent, current.Nodes[0].X));
        await SaveAsync(userId, climbId, current.Revision, Node(First, photoId, 0.3));
        Assert.Equal(0.3, await ShownXAsync(userId, climbId, first.Id));
        Assert.Equal(0.2, await ShownXAsync(userId, climbId, moved.Id));
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task RemovingASession_HandsItsVersionToTheNextOneWithout(bool deleteWholeSession)
    {
        var userId = await AddUserAsync("alice");
        var (climbId, photoId) = await AddClimbAsync(userId);
        var removed = await AddSessionAsync(userId, climbId, 10);
        await SaveAsync(userId, climbId, 0, Node(First, photoId, 0.1));
        var next = await AddSessionAsync(userId, climbId, 15);
        await AddSessionAsync(userId, climbId, 20);
        await SaveAsync(userId, climbId, 1, Node(First, photoId, 0.2));

        if (deleteWholeSession)
        {
            await DeleteSessionAsync(userId, removed.Id);
        }
        else
        {
            using var db = _testDb.CreateContext();
            await _media.CreateSessionService(db).DeleteSessionClimbAsync(userId, removed.SessionClimbId);
        }

        Assert.Equal(0.1, await ShownXAsync(userId, climbId, next.Id));
        Assert.Equal(0.2, await ShownXAsync(userId, climbId));
    }

    [Fact]
    public async Task DeletingTheLatestSession_KeepsTheCurrentMapAndTheNextEditMovesIt()
    {
        var userId = await AddUserAsync("alice");
        var (climbId, photoId) = await AddClimbAsync(userId);
        var remaining = await AddSessionAsync(userId, climbId, 10);
        await SaveAsync(userId, climbId, 0, Node(First, photoId, 0.1));
        var deleted = await AddSessionAsync(userId, climbId, 20);
        await SaveAsync(userId, climbId, 1, Node(First, photoId, 0.2));

        await DeleteSessionAsync(userId, deleted.Id);

        var current = await GetAsync(userId, climbId, remaining.Id);
        Assert.Equal((true, 0.2, 2), (current.IsCurrent, current.Nodes[0].X, current.Revision));
        await SaveAsync(userId, climbId, 2, Node(First, photoId, 0.3));
        Assert.Equal(0.3, await ShownXAsync(userId, climbId, remaining.Id));
        Assert.Equal(1, await CountVersionsAsync());
    }

    [Fact]
    public async Task DeletingEverySession_KeepsTheCurrentMapAsTheStartingVersion()
    {
        var userId = await AddUserAsync("alice");
        var (climbId, photoId) = await AddClimbAsync(userId);
        await SaveAsync(userId, climbId, 0, Node(First, photoId, 0.1));
        var first = await AddSessionAsync(userId, climbId, 10);
        await SaveAsync(userId, climbId, 1, Node(First, photoId, 0.2));
        var second = await AddSessionAsync(userId, climbId, 20);
        await SaveAsync(userId, climbId, 2, Node(First, photoId, 0.3));

        await DeleteSessionAsync(userId, second.Id);
        await DeleteSessionAsync(userId, first.Id);

        var current = await GetAsync(userId, climbId);
        Assert.Equal((0.3, 3), (current.Nodes[0].X, current.Revision));
        Assert.Null(current.SavesTo);
        await SaveAsync(userId, climbId, 3, Node(First, photoId, 0.4));
        Assert.Equal(0.4, await ShownXAsync(userId, climbId));
        using var db = _testDb.CreateContext();
        Assert.True((await db.BetaMapVersions.SingleAsync()).IsStarting);
    }

    [Fact]
    public async Task StaleSaves_AreConflictsThatWriteNothing_ButRepeatedOnesAreNot()
    {
        var userId = await AddUserAsync("alice");
        var (climbId, photoId) = await AddClimbAsync(userId);
        await SaveAsync(userId, climbId, 0, Node(First, photoId, 0.1));
        await SaveTextAsync(userId, climbId, First, 0, "Heel hook", "");
        var saved = await SaveAsync(userId, climbId, 2, Node(First, photoId, 0.2));

        await Assert.ThrowsAsync<BetaMapConflictException>(
            () => SaveAsync(userId, climbId, 2, Node(First, photoId, 0.9)));
        await Assert.ThrowsAsync<BetaMapConflictException>(
            () => SaveTextAsync(userId, climbId, First, 0, "Toe hook", ""));

        await SaveAsync(userId, climbId, 2, Node(First, photoId, 0.2));
        await SaveTextAsync(userId, climbId, First, 0, "Heel hook", "");
        var current = await GetAsync(userId, climbId);
        Assert.Equal(saved.Revision, current.Revision);
        Assert.Equal(("Heel hook", 0.2), (current.Nodes[0].Title, current.Nodes[0].X));
    }

    // Runs a whole second save at the moment when the first has checked but not yet written.
    [Theory]
    [InlineData(false)] // both make the session's first edit
    [InlineData(true)] // both change the version it already has
    public async Task OverlappingSaves_OneGetsAConflict(bool hasVersion)
    {
        var userId = await AddUserAsync("alice");
        var (climbId, photoId) = await AddClimbAsync(userId);
        if (hasVersion)
        {
            await AddSessionAsync(userId, climbId, 10);
        }

        await SaveAsync(userId, climbId, 0, Node(First, photoId, 0.1));
        if (!hasVersion)
        {
            await AddSessionAsync(userId, climbId, 10);
        }

        using var db = _testDb.CreateContext();
        // The event can't be awaited. Task.Run, because blocking on xUnit's threads could deadlock.
        db.SavingChanges += (_, _) =>
            Task.Run(() => SaveAsync(userId, climbId, 1, Node(First, photoId, 0.2))).GetAwaiter().GetResult();
        await Assert.ThrowsAsync<BetaMapConflictException>(() => _media.CreateBetaMapService(db)
            .SaveBetaMapAsync(userId, climbId, Drawing(1, Node(First, photoId, 0.9))));

        var current = await GetAsync(userId, climbId);
        Assert.Equal((0.2, 2), (current.Nodes[0].X, current.Revision));
    }

    // The other save makes the session's version, so this one finds it there, already newer.
    [Fact]
    public async Task SaveBetweenTheTwoReadsOfAnother_IsNotOverwritten()
    {
        var userId = await AddUserAsync("alice");
        var (climbId, photoId) = await AddClimbAsync(userId);
        await SaveAsync(userId, climbId, 0, Node(First, photoId, 0.1));
        await AddSessionAsync(userId, climbId, 10);
        var interceptor = new BeforePhotosAreRead(
            () => SaveAsync(userId, climbId, 1, Node(First, photoId, 0.2)));
        var options = new DbContextOptionsBuilder<AppDbContext>();
        options.UseAppPostgres(_testDb.ConnectionString).AddInterceptors(interceptor);

        using var db = new AppDbContext(options.Options);
        await Assert.ThrowsAsync<BetaMapConflictException>(() => _media.CreateBetaMapService(db)
            .SaveBetaMapAsync(userId, climbId, Drawing(1, Node(First, photoId, 0.9))));

        Assert.True(interceptor.HasRun);
        var current = await GetAsync(userId, climbId);
        Assert.Equal((0.2, 2), (current.Nodes[0].X, current.Revision));
    }

    // Runs something once, just before the climb's photos are read. A save does that after
    // reading the current map, and before reading the version it will change.
    private sealed class BeforePhotosAreRead(Func<Task> action) : DbCommandInterceptor
    {
        public bool HasRun { get; private set; }

        public override async ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(
            DbCommand command, CommandEventData eventData, InterceptionResult<DbDataReader> result,
            CancellationToken cancellationToken = default)
        {
            if (!HasRun && command.CommandText.Contains("FROM \"Media\""))
            {
                HasRun = true;
                await action();
            }

            return result;
        }
    }

    [Fact]
    public async Task DeletingASession_WhileItsMapIsEdited_KeepsTheEdit()
    {
        var userId = await AddUserAsync("alice");
        var (climbId, photoId) = await AddClimbAsync(userId);
        var session = await AddSessionAsync(userId, climbId, 10);
        await SaveAsync(userId, climbId, 0, Node(First, photoId, 0.1));

        using var db = _testDb.CreateContext();
        var hasEdited = false;
        db.SavingChanges += (_, _) =>
        {
            if (!hasEdited)
            {
                hasEdited = true;
                Task.Run(() => SaveAsync(userId, climbId, 1, Node(First, photoId, 0.2))).GetAwaiter().GetResult();
            }
        };
        await _media.CreateSessionService(db).DeleteSessionAsync(userId, session.Id);

        Assert.True(hasEdited);
        await Assert.ThrowsAsync<NotFoundException>(() => SessionsAsync(s => s.GetSessionAsync(userId, session.Id)));
        var current = await GetAsync(userId, climbId);
        Assert.Equal((0.2, 2), (current.Nodes[0].X, current.Revision));
    }

    [Fact]
    public async Task AnotherUsersClimbOrSession_IsNotFound()
    {
        var alice = await AddUserAsync("alice");
        var bob = await AddUserAsync("bob");
        var (climbId, photoId) = await AddClimbAsync(alice);
        await SaveAsync(alice, climbId, 0, Node(First, photoId));
        var (bobsClimbId, _) = await AddClimbAsync(bob);
        var bobsSession = await AddSessionAsync(bob, bobsClimbId, 10);

        await Assert.ThrowsAsync<NotFoundException>(() => GetAsync(bob, climbId));
        await Assert.ThrowsAsync<NotFoundException>(() => SaveAsync(bob, climbId, 1));
        await Assert.ThrowsAsync<NotFoundException>(() => SaveTextAsync(bob, climbId, First, 0, "Mine", ""));
        await Assert.ThrowsAsync<NotFoundException>(() => GetAsync(alice, climbId, bobsSession.Id));
        Assert.Equal("", Assert.Single((await GetAsync(alice, climbId)).Nodes).Title);
    }

    [Fact]
    public async Task Nodes_CanStayOnARemovedPhotoButNotBeAddedToIt()
    {
        var userId = await AddUserAsync("alice");
        var (climbId, photoId) = await AddClimbAsync(userId);
        var (_, otherClimbsPhotoId) = await AddClimbAsync(userId);
        await SaveAsync(userId, climbId, 0, Node(First, photoId, 0.1));
        Assert.Equal([photoId], (await ClimbsAsync(s => s.GetTimelineAsync(userId, climbId))).BetaMapPhotoIds);
        await RemovePhotoAsync(userId, climbId, photoId);

        await Assert.ThrowsAsync<NotFoundException>(
            () => SaveAsync(userId, climbId, 1, Node(First, photoId), Node(Second, photoId)));
        await Assert.ThrowsAsync<NotFoundException>(
            () => SaveAsync(userId, climbId, 1, Node(First, photoId), Node(Second, otherClimbsPhotoId)));

        var moved = await SaveAsync(userId, climbId, 1, Node(First, photoId, 0.8));
        Assert.Equal(0.8, Assert.Single(moved.Nodes).X);
        Assert.Equal([photoId], moved.RemovedPhotoIds);
        Assert.Equal(photoId, Assert.Single(moved.Photos).Id);
    }

    [Fact]
    public async Task Cleanup_KeepsAPhotoUntilNoVersionUsesIt()
    {
        var userId = await AddUserAsync("alice");
        var (climbId, oldPhotoId) = await AddClimbAsync(userId);
        var newPhotoId = await AddPhotoAsync(userId, climbId);
        var older = await AddSessionAsync(userId, climbId, 10);
        await SaveAsync(userId, climbId, 0, Node(First, oldPhotoId));
        await AddSessionAsync(userId, climbId, 20);
        await SaveAsync(userId, climbId, 1, Node(Second, newPhotoId));
        await RemovePhotoAsync(userId, climbId, oldPhotoId);

        Assert.Equal([oldPhotoId, newPhotoId], await CleanUpAsync());

        // Its version isn't current, and the next session has its own, so it goes too.
        await DeleteSessionAsync(userId, older.Id);
        Assert.Equal([newPhotoId], await CleanUpAsync());
    }

    [Fact]
    public async Task DeletingAClimb_DeletesItsMapAndFreesItsPhotos()
    {
        var userId = await AddUserAsync("alice");
        var (climbId, photoId) = await AddClimbAsync(userId);
        await SaveAsync(userId, climbId, 0, Node(First, photoId));

        using (var db = _testDb.CreateContext())
        {
            await _media.CreateClimbService(db).DeleteClimbAsync(userId, climbId);
        }

        Assert.Equal(0, await CountVersionsAsync());
        Assert.Empty(await CleanUpAsync());
    }

    private async Task RemovePhotoAsync(int userId, int climbId, int photoId)
    {
        using var db = _testDb.CreateContext();
        await _media.CreateClimbService(db).DeletePhotoAsync(userId, climbId, photoId);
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
}
