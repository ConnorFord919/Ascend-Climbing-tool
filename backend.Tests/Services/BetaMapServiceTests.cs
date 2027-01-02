using System.Data.Common;
using Ascend.Api.Data;
using Ascend.Api.Dtos.BetaMaps;
using Ascend.Api.Dtos.Climbs;
using Ascend.Api.Dtos.Sessions;
using Ascend.Api.Exceptions;
using Ascend.Api.Models;
using Ascend.Api.Services;
using Ascend.Api.Tests.Fakes;
using Ascend.Api.Validation;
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

    // Without a session, these save to the climb's latest one.
    private Task<BetaMapResponse> SaveAsync(
        int userId, int climbId, int revision, params SaveBetaMapNodeRequest[] nodes) =>
        MapsAsync(s => s.SaveBetaMapAsync(userId, climbId, null, Drawing(revision, nodes)));

    private Task<BetaMapResponse> SaveInAsync(
        int sessionId, int userId, int climbId, int revision, params SaveBetaMapNodeRequest[] nodes) =>
        MapsAsync(s => s.SaveBetaMapAsync(userId, climbId, sessionId, Drawing(revision, nodes)));

    private Task<BetaMapResponse> SaveTextAsync(
        int userId, int climbId, Guid nodeId, int textRevision, string title, string notes, int? sessionId = null) =>
        MapsAsync(s => s.SaveNodeTextAsync(userId, climbId, sessionId, nodeId, new SaveBetaMapNodeTextRequest
        {
            TextRevision = textRevision,
            Title = title,
            Notes = notes,
        }));

    private Task<BetaMapResponse> AddNodePhotoAsync(
        int userId, int climbId, Guid nodeId, Guid? uploadId = null, int? sessionId = null) =>
        MapsAsync(s => s.AddNodePhotoAsync(
            userId, climbId, sessionId, nodeId, TestMedia.Upload(uploadId: uploadId)));

    private Task<BetaMapResponse> DeleteNodePhotoAsync(
        int userId, int climbId, Guid nodeId, int photoId, int? sessionId = null) =>
        MapsAsync(s => s.DeleteNodePhotoAsync(userId, climbId, sessionId, nodeId, photoId));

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
        Assert.Equal(latest.Id, before.SavesTo!.Id);
        var saved = await SaveAsync(
            userId, climbId, before.Revision, Node(Second, photoId, 0.2), Node(First, photoId, 0.9));

        Assert.Equal([Second, First], saved.Nodes.Select(n => n.Id));
        Assert.Equal(("Heel hook", "Left foot high", 0.9), (saved.Nodes[1].Title, saved.Nodes[1].Notes, saved.Nodes[1].X));
        var shownInOlder = await GetAsync(userId, climbId, older.Id);
        Assert.Equal(older.Id, shownInOlder.SavesTo!.Id);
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
    public async Task NodePhoto_StaysThroughOtherEdits_AndDeletingItLeavesTheOlderSession()
    {
        var userId = await AddUserAsync("alice");
        var (climbId, photoId) = await AddClimbAsync(userId);
        var older = await AddSessionAsync(userId, climbId, 10);
        await SaveAsync(userId, climbId, 0, Node(First, photoId), Node(Second, photoId));
        var added = await AddNodePhotoAsync(userId, climbId, First);
        Assert.Equal(2, added.Revision);
        Assert.Empty(added.Nodes[1].Photos);
        var notePhotoId = Assert.Single(added.Nodes[0].Photos).Id;
        Assert.Equal([photoId], added.Photos.Select(p => p.Id)); // it isn't one to draw on

        // Both copied to the new session and changed there.
        await AddSessionAsync(userId, climbId, 20);
        await SaveAsync(userId, climbId, 2, Node(First, photoId, 0.9), Node(Second, photoId));
        var edited = await SaveTextAsync(userId, climbId, First, 0, "Heel hook", "");
        Assert.Equal(notePhotoId, Assert.Single(edited.Nodes[0].Photos).Id);

        await DeleteNodePhotoAsync(userId, climbId, First, notePhotoId);

        var current = await GetAsync(userId, climbId);
        Assert.Empty(current.Nodes[0].Photos);
        Assert.Equal(("Heel hook", 0.9), (current.Nodes[0].Title, current.Nodes[0].X));
        var shownInOlder = await GetAsync(userId, climbId, older.Id);
        Assert.Equal(notePhotoId, Assert.Single(shownInOlder.Nodes[0].Photos).Id);
    }

    [Fact]
    public async Task AddingANodePhoto_InANewSession_LeavesTheOlderVersionWithoutIt()
    {
        var userId = await AddUserAsync("alice");
        var (climbId, photoId) = await AddClimbAsync(userId);
        var older = await AddSessionAsync(userId, climbId, 10);
        await SaveAsync(userId, climbId, 0, Node(First, photoId));
        await AddSessionAsync(userId, climbId, 20);

        await AddNodePhotoAsync(userId, climbId, First);

        Assert.Single((await GetAsync(userId, climbId)).Nodes[0].Photos);
        Assert.Empty((await GetAsync(userId, climbId, older.Id)).Nodes[0].Photos);
    }

    [Fact]
    public async Task NodePhoto_RetryAddsNothing_ButOneOverTheLimitOrReusedIsRefused()
    {
        var userId = await AddUserAsync("alice");
        var (climbId, photoId) = await AddClimbAsync(userId);
        var session = await AddSessionAsync(userId, climbId, 10);
        await SaveAsync(userId, climbId, 0, Node(First, photoId), Node(Second, photoId));
        var uploadId = Guid.NewGuid();

        var added = await AddNodePhotoAsync(userId, climbId, First, uploadId);
        Assert.Equivalent(added, await AddNodePhotoAsync(userId, climbId, First, uploadId));
        for (var count = 1; count < ValidationRules.BetaMapNodeMaxPhotos; count++)
        {
            await AddNodePhotoAsync(userId, climbId, First);
        }

        var storedFiles = _media.Storage.Files.Count;
        await Assert.ThrowsAsync<BetaMapNodePhotoLimitException>(() => AddNodePhotoAsync(userId, climbId, First));
        Assert.Equal(storedFiles, _media.Storage.Files.Count);

        await Assert.ThrowsAsync<UploadIdReusedException>(() => AddNodePhotoAsync(userId, climbId, Second, uploadId));
        await Assert.ThrowsAsync<UploadIdReusedException>(
            () => ClimbsAsync(s => s.AddPhotoAsync(userId, climbId, TestMedia.Upload(uploadId: uploadId))));
        await Assert.ThrowsAsync<UploadIdReusedException>(
            () => SessionsAsync(s => s.AddPhotoAsync(userId, session.Id, TestMedia.Upload(uploadId: uploadId))));
        using var db = _testDb.CreateContext();
        await Assert.ThrowsAsync<UploadIdReusedException>(() => _media.CreateHighPointService(db)
            .AddPhotoAsync(userId, climbId, session.Id, TestMedia.Upload(uploadId: uploadId)));
    }

    [Fact]
    public async Task PuttingBackADeletedNode_RestoresItsPhotos_ButNeverAnotherUsers()
    {
        var userId = await AddUserAsync("alice");
        var (climbId, photoId) = await AddClimbAsync(userId);
        await SaveAsync(userId, climbId, 0, Node(First, photoId), Node(Second, photoId));
        var notePhotoId = (await AddNodePhotoAsync(userId, climbId, First)).Nodes[0].Photos.Single().Id;
        var bob = await AddUserAsync("bob");
        var (bobsClimbId, bobsPhotoId) = await AddClimbAsync(bob);
        await SaveAsync(bob, bobsClimbId, 0, Node(First, bobsPhotoId));
        var bobsNotePhotoId = (await AddNodePhotoAsync(bob, bobsClimbId, First)).Nodes[0].Photos.Single().Id;
        await DeleteNodePhotoAsync(bob, bobsClimbId, First, bobsNotePhotoId); // so it is unused

        SaveBetaMapNodeRequest WithPhotos(Guid id, double x, params int[] notePhotoIds)
        {
            var node = Node(id, photoId, x);
            node.NotePhotoIds = [.. notePhotoIds];
            return node;
        }

        var deleted = await SaveAsync(userId, climbId, 2, Node(Second, photoId));
        var stolen = await SaveAsync(
            userId, climbId, deleted.Revision, WithPhotos(First, 0.5, bobsNotePhotoId), Node(Second, photoId));
        Assert.Empty(stolen.Nodes[0].Photos);

        deleted = await SaveAsync(userId, climbId, stolen.Revision, Node(Second, photoId));
        var putBack = await SaveAsync(
            userId, climbId, deleted.Revision, WithPhotos(First, 0.5, notePhotoId), Node(Second, photoId));
        Assert.Equal(notePhotoId, Assert.Single(putBack.Nodes[0].Photos).Id);

        // Ignored for a node that is on the map.
        var moved = await SaveAsync(
            userId, climbId, putBack.Revision, WithPhotos(First, 0.9), Node(Second, photoId));
        Assert.Equal(notePhotoId, Assert.Single(moved.Nodes[0].Photos).Id);
    }

    [Fact]
    public async Task Timeline_SaysWhichSessionsHaveABetaMap()
    {
        var userId = await AddUserAsync("alice");
        var (climbId, photoId) = await AddClimbAsync(userId);
        await AddSessionAsync(userId, climbId, 10);
        await SaveAsync(userId, climbId, 0, Node(First, photoId));
        await AddSessionAsync(userId, climbId, 20);
        await SaveAsync(userId, climbId, 1); // every node deleted
        // Backdated: one from before there was a map, and one that shows the map of the 10th.
        await AddSessionAsync(userId, climbId, 5);
        await AddSessionAsync(userId, climbId, 15);

        var timeline = await ClimbsAsync(s => s.GetTimelineAsync(userId, climbId));
        Assert.Equal([false, true, true, false], timeline.Entries.Select(e => e.HasBetaMap));
        Assert.False(timeline.HasBetaMap);

        // Deleting the latest session keeps its map, still without nodes, as the current one.
        await DeleteSessionAsync(userId, timeline.Entries[^1].SessionId);
        timeline = await ClimbsAsync(s => s.GetTimelineAsync(userId, climbId));
        Assert.Equal([false, true, false], timeline.Entries.Select(e => e.HasBetaMap));
        Assert.False(timeline.HasBetaMap);

        // A map from before the first session is in every one that doesn't have its own.
        var (startedId, startedPhotoId) = await AddClimbAsync(userId);
        await SaveAsync(userId, startedId, 0, Node(First, startedPhotoId));
        await AddSessionAsync(userId, startedId, 10);
        await AddSessionAsync(userId, startedId, 20);

        var started = await ClimbsAsync(s => s.GetTimelineAsync(userId, startedId));
        Assert.Equal([true, true], started.Entries.Select(e => e.HasBetaMap));
        Assert.True(started.HasBetaMap);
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
        var beforeTheMap = await GetAsync(userId, climbId, before.Id);
        Assert.Empty(beforeTheMap.Nodes);
        Assert.Equal([photoId], beforeTheMap.Photos.Select(p => p.Id)); // so one can be drawn there too
        Assert.Equal(0.2, await ShownXAsync(userId, climbId, twentieth.Id));
        var current = await GetAsync(userId, climbId);
        Assert.Equal((0.2, twentieth.Id), (current.Nodes[0].X, current.SavesTo!.Id));
    }

    [Fact]
    public async Task EditingAnOldSession_ChangesItAndLaterOnesWithoutTheirOwnVersion()
    {
        var userId = await AddUserAsync("alice");
        var (climbId, photoId) = await AddClimbAsync(userId);
        var earliest = (await AddSessionAsync(userId, climbId, 5)).Id;
        await SaveAsync(userId, climbId, 0, Node(First, photoId, 0.1));
        var latest = (await AddSessionAsync(userId, climbId, 20)).Id;
        await SaveAsync(userId, climbId, 1, Node(First, photoId, 0.2));
        var old = (await AddSessionAsync(userId, climbId, 10)).Id;
        var after = (await AddSessionAsync(userId, climbId, 15)).Id;

        var saved = await SaveInAsync(old, userId, climbId, 1, Node(First, photoId, 0.5));

        Assert.Equal((old, old, 3, 3), (saved.Session!.Id, saved.SavesTo!.Id, saved.Revision, saved.LastRevision));
        Assert.Equal(0.1, await ShownXAsync(userId, climbId, earliest));
        Assert.Equal(0.5, await ShownXAsync(userId, climbId, old));
        Assert.Equal(0.5, await ShownXAsync(userId, climbId, after));
        Assert.Equal(0.2, await ShownXAsync(userId, climbId, latest));
        // The last edit isn't the current map: the latest session has its own.
        var current = await GetAsync(userId, climbId);
        Assert.Equal((0.2, 2, 3), (current.Nodes[0].X, current.Revision, current.LastRevision));

        // Each session's map goes on from its own revision.
        await Assert.ThrowsAsync<BetaMapConflictException>(
            () => SaveInAsync(old, userId, climbId, 1, Node(First, photoId, 0.9)));
        await SaveAsync(userId, climbId, 2, Node(First, photoId, 0.3));
        await SaveInAsync(old, userId, climbId, 3, Node(First, photoId, 0.6));
        Assert.Equal(0.3, await ShownXAsync(userId, climbId));
        Assert.Equal(0.6, await ShownXAsync(userId, climbId, old));
    }

    [Fact]
    public async Task EditingAnOldSession_ChangesTheCurrentMapWhenNoLaterOneHasItsOwn()
    {
        var userId = await AddUserAsync("alice");
        var (climbId, photoId) = await AddClimbAsync(userId);
        await SaveAsync(userId, climbId, 0, Node(First, photoId, 0.1));
        var old = (await AddSessionAsync(userId, climbId, 10)).Id;
        var latest = (await AddSessionAsync(userId, climbId, 20)).Id;

        await SaveInAsync(old, userId, climbId, 1, Node(First, photoId, 0.5));

        Assert.Equal(0.5, await ShownXAsync(userId, climbId, latest));
        Assert.Equal(0.5, await ShownXAsync(userId, climbId));
    }

    [Fact]
    public async Task NotesAndPhotosOfAnOldSession_CanBeChangedWithoutTouchingTheOthers()
    {
        var userId = await AddUserAsync("alice");
        var (climbId, photoId) = await AddClimbAsync(userId);
        var earliest = (await AddSessionAsync(userId, climbId, 5)).Id;
        await SaveAsync(userId, climbId, 0, Node(First, photoId));
        var old = (await AddSessionAsync(userId, climbId, 10)).Id;
        var latest = (await AddSessionAsync(userId, climbId, 20)).Id;
        await SaveTextAsync(userId, climbId, First, 0, "Toe hook", "");

        await SaveTextAsync(userId, climbId, First, 0, "Heel hook", "", old);
        var added = await AddNodePhotoAsync(userId, climbId, First, sessionId: old);

        var node = Assert.Single(added.Nodes);
        Assert.Equal("Heel hook", node.Title);
        foreach (var (sessionId, title) in new[] { (earliest, ""), (latest, "Toe hook") })
        {
            var other = Assert.Single((await GetAsync(userId, climbId, sessionId)).Nodes);
            Assert.Equal(title, other.Title);
            Assert.Empty(other.Photos);
        }

        await DeleteNodePhotoAsync(userId, climbId, First, Assert.Single(node.Photos).Id, old);
        Assert.Empty((await GetAsync(userId, climbId, old)).Nodes[0].Photos);
    }

    // The current map is what the latest session shows, so moving a session can change which it is.
    [Fact]
    public async Task ChangingASessionsDate_MovesItsMapAlongWithIt()
    {
        var userId = await AddUserAsync("alice");
        var (climbId, photoId) = await AddClimbAsync(userId);
        var first = await AddSessionAsync(userId, climbId, 10);
        await SaveAsync(userId, climbId, 0, Node(First, photoId, 0.1));
        var moved = await AddSessionAsync(userId, climbId, 20);
        await SaveAsync(userId, climbId, 1, Node(First, photoId, 0.2));

        await SessionsAsync(s => s.UpdateSessionAsync(userId, moved.Id, OnDay(5)));

        var current = await GetAsync(userId, climbId);
        Assert.Equal((first.Id, 0.1), (current.SavesTo!.Id, current.Nodes[0].X));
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
        Assert.Equal((0.2, 2), (current.Nodes[0].X, current.Revision));
        await SaveAsync(userId, climbId, 2, Node(First, photoId, 0.3));
        Assert.Equal(0.3, await ShownXAsync(userId, climbId, remaining.Id));
        Assert.Equal(1, await CountVersionsAsync());
    }

    [Fact]
    public async Task DeletingTheLatestSession_AfterAnOlderOneWasEdited_StillKeepsTheCurrentMap()
    {
        var userId = await AddUserAsync("alice");
        var (climbId, photoId) = await AddClimbAsync(userId);
        var oldest = (await AddSessionAsync(userId, climbId, 5)).Id;
        await SaveAsync(userId, climbId, 0, Node(First, photoId, 0.1));
        var remaining = (await AddSessionAsync(userId, climbId, 10)).Id;
        var deleted = (await AddSessionAsync(userId, climbId, 20)).Id;
        await SaveAsync(userId, climbId, 1, Node(First, photoId, 0.2));
        await SaveInAsync(remaining, userId, climbId, 1, Node(First, photoId, 0.5)); // the highest revision

        await DeleteSessionAsync(userId, deleted);
        Assert.Equal(0.2, await ShownXAsync(userId, climbId, remaining));

        // It waits for an edit of the latest session, not of an older one.
        await SaveInAsync(oldest, userId, climbId, 1, Node(First, photoId, 0.6));
        Assert.Equal(0.6, await ShownXAsync(userId, climbId, oldest));
        Assert.Equal(0.2, await ShownXAsync(userId, climbId, remaining));

        await SaveInAsync(remaining, userId, climbId, 2, Node(First, photoId, 0.3));
        Assert.Equal(0.3, await ShownXAsync(userId, climbId));
        Assert.Equal(0.6, await ShownXAsync(userId, climbId, oldest));
        Assert.Equal(2, await CountVersionsAsync());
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
            .SaveBetaMapAsync(userId, climbId, null, Drawing(1, Node(First, photoId, 0.9))));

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
            .SaveBetaMapAsync(userId, climbId, null, Drawing(1, Node(First, photoId, 0.9))));

        Assert.True(interceptor.HasRun);
        var current = await GetAsync(userId, climbId);
        Assert.Equal((0.2, 2), (current.Nodes[0].X, current.Revision));
    }

    // The later session's first edit copies the earlier one's map, so it mustn't copy an old one.
    [Fact]
    public async Task EditOfTheEarlierSession_WhileItsMapIsCopiedToALaterOne_IsNotLost()
    {
        var userId = await AddUserAsync("alice");
        var (climbId, photoId) = await AddClimbAsync(userId);
        var earlier = (await AddSessionAsync(userId, climbId, 10)).Id;
        await SaveAsync(userId, climbId, 0, Node(First, photoId, 0.1));
        var later = (await AddSessionAsync(userId, climbId, 20)).Id;
        var interceptor = new BeforePhotosAreRead(
            () => SaveInAsync(earlier, userId, climbId, 1, Node(First, photoId, 0.2)));
        var options = new DbContextOptionsBuilder<AppDbContext>();
        options.UseAppPostgres(_testDb.ConnectionString).AddInterceptors(interceptor);

        using var db = new AppDbContext(options.Options);
        await Assert.ThrowsAsync<BetaMapConflictException>(() => _media.CreateBetaMapService(db)
            .AddNodePhotoAsync(userId, climbId, later, First, TestMedia.Upload()));

        Assert.True(interceptor.HasRun);
        Assert.Equal(0.2, await ShownXAsync(userId, climbId, earlier));
        Assert.Equal(0.2, await ShownXAsync(userId, climbId, later));
    }

    // Runs something once, just before the climb's photos or an upload are looked up. A change
    // does that after reading the map shown, and before reading the version it will change.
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
        var notePhotoId = (await AddNodePhotoAsync(alice, climbId, First)).Nodes[0].Photos.Single().Id;

        await Assert.ThrowsAsync<NotFoundException>(() => GetAsync(bob, climbId));
        await Assert.ThrowsAsync<NotFoundException>(() => SaveAsync(bob, climbId, 1));
        await Assert.ThrowsAsync<NotFoundException>(() => SaveTextAsync(bob, climbId, First, 0, "Mine", ""));
        await Assert.ThrowsAsync<NotFoundException>(() => AddNodePhotoAsync(bob, climbId, First));
        await Assert.ThrowsAsync<NotFoundException>(() => AddNodePhotoAsync(bob, bobsClimbId, First));
        await Assert.ThrowsAsync<NotFoundException>(() => DeleteNodePhotoAsync(bob, climbId, First, notePhotoId));
        // Nor can a session the climb isn't in be used, whoever it belongs to.
        var (otherClimbId, _) = await AddClimbAsync(alice);
        var otherSession = await AddSessionAsync(alice, otherClimbId, 10);
        foreach (var sessionId in new[] { bobsSession.Id, otherSession.Id })
        {
            await Assert.ThrowsAsync<NotFoundException>(() => GetAsync(alice, climbId, sessionId));
            await Assert.ThrowsAsync<NotFoundException>(() => SaveInAsync(sessionId, alice, climbId, 2));
            await Assert.ThrowsAsync<NotFoundException>(
                () => SaveTextAsync(alice, climbId, First, 0, "Mine", "", sessionId));
            await Assert.ThrowsAsync<NotFoundException>(
                () => AddNodePhotoAsync(alice, climbId, First, sessionId: sessionId));
            await Assert.ThrowsAsync<NotFoundException>(
                () => DeleteNodePhotoAsync(alice, climbId, First, notePhotoId, sessionId));
        }

        var node = Assert.Single((await GetAsync(alice, climbId)).Nodes);
        Assert.Equal("", node.Title);
        Assert.Equal(notePhotoId, Assert.Single(node.Photos).Id);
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
    public async Task Cleanup_KeepsANodesPhotoUntilNoVersionHasIt()
    {
        var userId = await AddUserAsync("alice");
        var (climbId, photoId) = await AddClimbAsync(userId);
        var older = await AddSessionAsync(userId, climbId, 10);
        await SaveAsync(userId, climbId, 0, Node(First, photoId));
        var notePhotoId = (await AddNodePhotoAsync(userId, climbId, First)).Nodes[0].Photos.Single().Id;
        await AddSessionAsync(userId, climbId, 20);
        await DeleteNodePhotoAsync(userId, climbId, First, notePhotoId);

        Assert.Equal([photoId, notePhotoId], await CleanUpAsync());

        await DeleteSessionAsync(userId, older.Id);
        Assert.Equal([photoId], await CleanUpAsync());
    }

    [Fact]
    public async Task DeletingAClimb_DeletesItsMapAndFreesItsPhotos()
    {
        var userId = await AddUserAsync("alice");
        var (climbId, photoId) = await AddClimbAsync(userId);
        await SaveAsync(userId, climbId, 0, Node(First, photoId));
        await AddNodePhotoAsync(userId, climbId, First);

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
