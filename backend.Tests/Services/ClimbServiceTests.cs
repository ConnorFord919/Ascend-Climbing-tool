using Ascend.Api.Dtos.Climbs;
using Ascend.Api.Exceptions;
using Ascend.Api.Models;
using Ascend.Api.Services;
using Ascend.Api.Tests.Fakes;
using Microsoft.EntityFrameworkCore;

namespace Ascend.Api.Tests.Services;

public sealed class ClimbServiceTests : IDisposable
{
    private readonly TestDb _testDb = new();

    public void Dispose() => _testDb.Dispose();

    private async Task<int> AddUserAsync(string username)
    {
        using var db = _testDb.CreateContext();
        var user = TestUser.Create(username);
        db.Users.Add(user);
        await db.SaveChangesAsync();
        return user.Id;
    }

    private async Task<int> AddLocationAsync(int userId, string name)
    {
        using var db = _testDb.CreateContext();
        var location = new Location { UserId = userId, Name = name };
        db.Locations.Add(location);
        await db.SaveChangesAsync();
        return location.Id;
    }

    // Runs each call on its own context, like separate requests.
    private async Task<T> CallAsync<T>(Func<ClimbService, Task<T>> call)
    {
        using var db = _testDb.CreateContext();
        return await call(new TestMedia().CreateClimbService(db));
    }

    private static CreateClimbRequest Request(string name, bool isProject = true, int? locationId = null) => new()
    {
        Name = name,
        Discipline = Discipline.Route,
        GradeSystem = GradeSystem.Ewbank,
        GradeRaw = "24",
        LocationId = locationId,
        IsProject = isProject,
    };

    [Fact]
    public async Task CreateClimb_Project_PersistsAsActiveWithTheGradeAsEntered()
    {
        var userId = await AddUserAsync("alice");

        var locationId = await AddLocationAsync(userId, "Paynes Ford");

        var created = await CallAsync(s => s.CreateClimbAsync(userId, Request("Long Route", locationId: locationId)));

        var saved = Assert.Single(await CallAsync(s => s.GetClimbsAsync(userId, isProject: true, isSent: null)));
        Assert.Equivalent(created, saved);
        Assert.Equal("Long Route", saved.Name);
        Assert.Equal(Discipline.Route, saved.Discipline);
        Assert.Equal(GradeSystem.Ewbank, saved.GradeSystem);
        Assert.Equal("24", saved.GradeRaw);
        Assert.Equal((locationId, "Paynes Ford"), (saved.LocationId, saved.LocationName));
        Assert.Equal(ProjectStatus.Active, saved.ProjectStatus);
    }

    [Fact]
    public async Task CreateClimb_AnotherUsersLocation_IsNotFound()
    {
        var alice = await AddUserAsync("alice");
        var bob = await AddUserAsync("bob");
        var locationId = await AddLocationAsync(alice, "Secret crag");

        await Assert.ThrowsAsync<NotFoundException>(
            () => CallAsync(s => s.CreateClimbAsync(bob, Request("X", locationId: locationId))));
    }

    [Fact]
    public async Task GetClimbs_FiltersByProjectNewestFirst()
    {
        var userId = await AddUserAsync("alice");
        await CallAsync(s => s.CreateClimbAsync(userId, Request("First")));
        await CallAsync(s => s.CreateClimbAsync(userId, Request("Warm-up", isProject: false)));
        await CallAsync(s => s.CreateClimbAsync(userId, Request("Second")));

        var projects = await CallAsync(s => s.GetClimbsAsync(userId, isProject: true, isSent: null));
        var others = await CallAsync(s => s.GetClimbsAsync(userId, isProject: false, isSent: null));
        var all = await CallAsync(s => s.GetClimbsAsync(userId, isProject: null, isSent: null));

        Assert.Equal(["Second", "First"], projects.Select(c => c.Name));
        Assert.Null(Assert.Single(others).ProjectStatus);
        Assert.Equal(3, all.Count);
    }

    [Fact]
    public async Task GetClimbs_NeverReturnsAnotherUsersClimbs()
    {
        var alice = await AddUserAsync("alice");
        var bob = await AddUserAsync("bob");
        await CallAsync(s => s.CreateClimbAsync(alice, Request("Secret")));

        Assert.Empty(await CallAsync(s => s.GetClimbsAsync(bob, isProject: null, isSent: null)));
    }

    [Fact]
    public async Task GetClimbs_FiltersBySent_CountingAReopenedProjectAsUnsent()
    {
        var userId = await AddUserAsync("alice");
        var completed = await CallAsync(s => s.CreateClimbAsync(userId, Request("Completed")));
        var reopened = await CallAsync(s => s.CreateClimbAsync(userId, Request("Reopened")));
        var sentWarmUp = await CallAsync(s => s.CreateClimbAsync(userId, Request("Sent warm-up", isProject: false)));
        var warmUp = await CallAsync(s => s.CreateClimbAsync(userId, Request("Warm-up", isProject: false)));
        await AddSessionAsync(
            userId, new DateOnly(2026, 12, 1), "Sends", (completed.Id, 1, []), (reopened.Id, 1, []), (sentWarmUp.Id, 1, []));
        await MarkSentAsync("Sends"); // leaves both projects active, as if reopened
        await AddSessionAsync(userId, new DateOnly(2026, 12, 2), "Attempts", (sentWarmUp.Id, 1, []), (warmUp.Id, 1, []));
        await CallAsync(s => s.UpdateProjectStatusAsync(
            userId, completed.Id, new UpdateProjectStatusRequest { ProjectStatus = ProjectStatus.Sent }));

        var sent = await CallAsync(s => s.GetClimbsAsync(userId, isProject: null, isSent: true));
        var unsent = await CallAsync(s => s.GetClimbsAsync(userId, isProject: null, isSent: false));
        var unsentNonProjects = await CallAsync(s => s.GetClimbsAsync(userId, isProject: false, isSent: false));

        Assert.Equal(["Sent warm-up", "Completed"], sent.Select(c => c.Name));
        Assert.Equal(["Warm-up", "Reopened"], unsent.Select(c => c.Name));
        Assert.Equal(["Warm-up"], unsentNonProjects.Select(c => c.Name));
    }

    [Fact]
    public async Task MakeProject_UnsentClimb_BecomesActive_AndAnExistingProjectIsLeftAlone()
    {
        var userId = await AddUserAsync("alice");
        var climb = await CallAsync(s => s.CreateClimbAsync(userId, Request("Warm-up", isProject: false)));
        await AddSessionAsync(userId, new DateOnly(2026, 12, 1), "Attempts", (climb.Id, 2, []));

        await CallAsync(s => s.MakeProjectAsync(userId, climb.Id));

        var saved = Assert.Single(await CallAsync(s => s.GetClimbsAsync(userId, isProject: true, isSent: null)));
        Assert.Equal((climb.Id, ProjectStatus.Active), (saved.Id, saved.ProjectStatus));

        await CallAsync(s => s.UpdateProjectStatusAsync(
            userId, climb.Id, new UpdateProjectStatusRequest { ProjectStatus = ProjectStatus.Shelved }));
        var again = await CallAsync(s => s.MakeProjectAsync(userId, climb.Id));
        Assert.Equal(ProjectStatus.Shelved, again.ProjectStatus);
    }

    [Fact]
    public async Task MakeProject_SentOrAnotherUsersClimb_IsRefused()
    {
        var alice = await AddUserAsync("alice");
        var bob = await AddUserAsync("bob");
        var climb = await CallAsync(s => s.CreateClimbAsync(alice, Request("Warm-up", isProject: false)));
        await AddSessionAsync(alice, new DateOnly(2026, 12, 1), "Send", (climb.Id, 1, []));
        await MarkSentAsync("Send");

        await Assert.ThrowsAsync<ClimbAlreadySentException>(() => CallAsync(s => s.MakeProjectAsync(alice, climb.Id)));
        await Assert.ThrowsAsync<NotFoundException>(() => CallAsync(s => s.MakeProjectAsync(bob, climb.Id)));
        Assert.Empty(await CallAsync(s => s.GetClimbsAsync(alice, isProject: true, isSent: null)));
    }

    // Each session's attempts and whether it was sent, oldest first.
    [Theory]
    [InlineData(new[] { 1 }, new[] { true }, true)]
    [InlineData(new[] { 2 }, new[] { true }, false)]
    [InlineData(new[] { 1, 1 }, new[] { false, true }, false)] // tried before
    [InlineData(new[] { 1, 3 }, new[] { true, true }, true)] // repeated later
    public async Task Flashed_MeansTheFirstAttemptEverWasTheSend(int[] attempts, bool[] sent, bool expected)
    {
        var userId = await AddUserAsync("alice");
        var climb = await CallAsync(s => s.CreateClimbAsync(userId, Request("Warm-up", isProject: false)));
        // Logged newest first: the dates decide, not when each was added.
        for (var i = attempts.Length - 1; i >= 0; i--)
        {
            await AddSessionAsync(userId, new DateOnly(2026, 12, 1 + i), $"Session {i}", (climb.Id, attempts[i], []));
            if (sent[i])
            {
                await MarkSentAsync($"Session {i}");
            }
        }

        Assert.Equal(expected, Assert.Single(await CallAsync(s => s.GetLogbookAsync(userId))).Flashed);
        Assert.Equal(expected, (await CallAsync(s => s.GetTimelineAsync(userId, climb.Id))).Flashed);
    }

    // Every climb in the session. Unlike SessionService, this doesn't complete projects.
    private async Task MarkSentAsync(string sessionTitle)
    {
        using var db = _testDb.CreateContext();
        await db.SessionClimbs
            .Where(sc => sc.Session.Title == sessionTitle)
            .ExecuteUpdateAsync(set => set.SetProperty(sc => sc.Sent, true));
    }

    [Fact]
    public async Task GetTimeline_ReturnsOnlyThisClimbsSessionsAndNotesOldestFirst()
    {
        var userId = await AddUserAsync("alice");
        var project = await CallAsync(s => s.CreateClimbAsync(userId, Request("Project")));
        var other = await CallAsync(s => s.CreateClimbAsync(userId, Request("Other")));
        // Logged out of order: the date decides, not when it was added.
        await AddSessionAsync(userId, new DateOnly(2026, 12, 20), "Later", (project.Id, 2, ["Stuck it", "Sent!"]));
        await AddSessionAsync(
            userId, new DateOnly(2026, 12, 1), "Earlier", (project.Id, 5, ["Worked the crux"]), (other.Id, 1, ["Not this"]));
        await AddSessionAsync(userId, new DateOnly(2026, 12, 10), "Without it", (other.Id, 1, []));

        var timeline = await CallAsync(s => s.GetTimelineAsync(userId, project.Id));

        Assert.Equal("Project", timeline.Climb.Name);
        Assert.Equal(["Earlier", "Later"], timeline.Entries.Select(e => e.SessionTitle));
        Assert.Equal([5, 2], timeline.Entries.Select(e => e.Attempts));
        Assert.Equal(["Worked the crux"], timeline.Entries[0].Blocks.Select(b => b.Text));
        Assert.Equal(["Stuck it", "Sent!"], timeline.Entries[1].Blocks.Select(b => b.Text));
    }

    [Fact]
    public async Task GetTimeline_AnotherUsersClimb_IsNotFound()
    {
        var alice = await AddUserAsync("alice");
        var bob = await AddUserAsync("bob");
        var project = await CallAsync(s => s.CreateClimbAsync(alice, Request("Secret")));

        await Assert.ThrowsAsync<NotFoundException>(() => CallAsync(s => s.GetTimelineAsync(bob, project.Id)));
    }

    [Fact]
    public async Task GetLogbook_ReturnsOnlyTheUsersSentClimbsWithTheirFirstSend()
    {
        var alice = await AddUserAsync("alice");
        var bob = await AddUserAsync("bob");
        var project = await CallAsync(s => s.CreateClimbAsync(alice, Request("Project")));
        var warmUp = await CallAsync(s => s.CreateClimbAsync(alice, Request("Warm-up", isProject: false)));
        var unsent = await CallAsync(s => s.CreateClimbAsync(alice, Request("Unsent")));
        // The project's repeat is logged before its first send.
        await AddSessionAsync(alice, new DateOnly(2026, 12, 20), "Repeat", (project.Id, 1, []));
        await AddSessionAsync(alice, new DateOnly(2026, 12, 5), "First send", (project.Id, 3, []));
        await AddSessionAsync(alice, new DateOnly(2026, 12, 10), "Warm-up", (warmUp.Id, 1, []));
        using (var db = _testDb.CreateContext())
        {
            await db.SessionClimbs.ExecuteUpdateAsync(set => set.SetProperty(sc => sc.Sent, true));
        }

        await AddSessionAsync(alice, new DateOnly(2026, 12, 1), "Attempts", (project.Id, 5, []), (unsent.Id, 2, []));

        var logbook = await CallAsync(s => s.GetLogbookAsync(alice));

        Assert.Equal(
            [("Warm-up", new DateOnly(2026, 12, 10)), ("Project", new DateOnly(2026, 12, 5))],
            logbook.Select(e => (e.Climb.Name, e.SentOn)));
        Assert.Empty(await CallAsync(s => s.GetLogbookAsync(bob)));
    }

    // A session with some climbs in it, each with its attempts and notes.
    private async Task AddSessionAsync(
        int userId, DateOnly date, string title, params (int ClimbId, int Attempts, string[] Notes)[] climbs)
    {
        using var db = _testDb.CreateContext();
        var session = new Session { UserId = userId, Date = date, Title = title };
        db.Sessions.Add(session);
        await db.SaveChangesAsync();
        foreach (var (climbId, attempts, notes) in climbs)
        {
            db.SessionClimbs.Add(new SessionClimb
            {
                SessionId = session.Id,
                ClimbId = climbId,
                Attempts = attempts,
                Blocks = notes
                    .Select((text, i) => new Block { SessionId = session.Id, Position = i, Text = text })
                    .ToList(),
            });
        }

        await db.SaveChangesAsync();
    }

    [Fact]
    public async Task UpdateProjectStatus_ChangesOnlyTheUsersOwnProjects()
    {
        var alice = await AddUserAsync("alice");
        var bob = await AddUserAsync("bob");
        var project = await CallAsync(s => s.CreateClimbAsync(alice, Request("Project")));
        var other = await CallAsync(s => s.CreateClimbAsync(alice, Request("Warm-up", isProject: false)));
        var shelved = new UpdateProjectStatusRequest { ProjectStatus = ProjectStatus.Shelved };

        await CallAsync(s => s.UpdateProjectStatusAsync(alice, project.Id, shelved));

        var saved = Assert.Single(await CallAsync(s => s.GetClimbsAsync(alice, isProject: true, isSent: null)));
        Assert.Equal(ProjectStatus.Shelved, saved.ProjectStatus);
        await Assert.ThrowsAsync<NotAProjectException>(
            () => CallAsync(s => s.UpdateProjectStatusAsync(alice, other.Id, shelved)));
        await Assert.ThrowsAsync<NotFoundException>(
            () => CallAsync(s => s.UpdateProjectStatusAsync(bob, project.Id, shelved)));
    }

    [Fact]
    public async Task EveryMethod_UnknownUser_ThrowsUserNotFound()
    {
        await Assert.ThrowsAsync<UserNotFoundException>(() => CallAsync(s => s.GetClimbsAsync(999, null, null)));
        await Assert.ThrowsAsync<UserNotFoundException>(() => CallAsync(s => s.CreateClimbAsync(999, Request("X"))));
        await Assert.ThrowsAsync<UserNotFoundException>(() => CallAsync(s => s.GetTimelineAsync(999, 1)));
        await Assert.ThrowsAsync<UserNotFoundException>(() => CallAsync(s => s.GetLogbookAsync(999)));
    }
}
