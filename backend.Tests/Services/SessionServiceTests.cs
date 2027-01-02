using Ascend.Api.Dtos.Climbs;
using Ascend.Api.Dtos.Sessions;
using Ascend.Api.Exceptions;
using Ascend.Api.Models;
using Ascend.Api.Services;
using Ascend.Api.Tests.Fakes;
using Microsoft.EntityFrameworkCore;

namespace Ascend.Api.Tests.Services;

public sealed class SessionServiceTests : IDisposable
{
    private static readonly DateOnly Today = new(2026, 12, 23);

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
    private async Task<T> CallAsync<T>(Func<SessionService, Task<T>> call)
    {
        using var db = _testDb.CreateContext();
        return await call(new TestMedia().CreateSessionService(db));
    }

    private async Task CallAsync(Func<SessionService, Task> call)
    {
        using var db = _testDb.CreateContext();
        await call(new TestMedia().CreateSessionService(db));
    }

    private Task<SessionResponse> AddSessionAsync(int userId, DateOnly? date = null) =>
        CallAsync(s => s.CreateSessionAsync(userId, new SaveSessionRequest { Date = date ?? Today }));

    private static AddSessionClimbRequest NewClimb(string name, bool isProject = false) => new()
    {
        NewClimb = new CreateClimbRequest
        {
            Name = name,
            Discipline = Discipline.Boulder,
            GradeSystem = GradeSystem.VScale,
            GradeRaw = "V3",
            IsProject = isProject,
        },
    };

    [Fact]
    public async Task CreateSession_StartsWithOneEmptyGeneralBlock()
    {
        var userId = await AddUserAsync("alice");

        var created = await AddSessionAsync(userId);

        var saved = await CallAsync(s => s.GetSessionAsync(userId, created.Id));
        Assert.Equal(Today, saved.Date);
        Assert.Equal("", Assert.Single(saved.Blocks).Text);
        Assert.Empty(saved.Climbs);
    }

    [Fact]
    public async Task SessionLocation_CanBeSetShownAndCleared()
    {
        var userId = await AddUserAsync("alice");
        var locationId = await AddLocationAsync(userId, "Castle Hill");
        var session = await CallAsync(s => s.CreateSessionAsync(
            userId, new SaveSessionRequest { Date = Today, LocationId = locationId }));

        var saved = await CallAsync(s => s.GetSessionAsync(userId, session.Id));
        Assert.Equal((locationId, "Castle Hill"), (saved.LocationId, saved.LocationName));
        Assert.Equal("Castle Hill", Assert.Single(await CallAsync(s => s.GetSessionsAsync(userId))).LocationName);

        await CallAsync(s => s.UpdateSessionAsync(userId, session.Id, new SaveSessionRequest { Date = Today }));

        saved = await CallAsync(s => s.GetSessionAsync(userId, session.Id));
        Assert.Null(saved.LocationId);
        Assert.Null(saved.LocationName);
    }

    [Fact]
    public async Task SessionRatingAndTimes_CanBeSetShownAndCleared()
    {
        var userId = await AddUserAsync("alice");
        var start = new TimeOnly(23, 30);
        var session = await CallAsync(s => s.CreateSessionAsync(
            userId, new SaveSessionRequest { Date = Today, Rating = 4, DurationMinutes = 150, StartTime = start }));

        var saved = await CallAsync(s => s.GetSessionAsync(userId, session.Id));
        Assert.Equal((4, 150, start), (saved.Rating, saved.DurationMinutes, saved.StartTime));
        Assert.Equal(150, Assert.Single(await CallAsync(s => s.GetSessionsAsync(userId))).DurationMinutes);

        await CallAsync(s => s.UpdateSessionAsync(
            userId, session.Id, new SaveSessionRequest { Date = Today, Rating = 2, DurationMinutes = 90 }));

        saved = await CallAsync(s => s.GetSessionAsync(userId, session.Id));
        Assert.Equal((2, 90, null), (saved.Rating, saved.DurationMinutes, saved.StartTime));

        await CallAsync(s => s.UpdateSessionAsync(userId, session.Id, new SaveSessionRequest { Date = Today }));

        saved = await CallAsync(s => s.GetSessionAsync(userId, session.Id));
        Assert.Null(saved.Rating);
        Assert.Null(saved.DurationMinutes);
    }

    [Fact]
    public async Task SessionConditions_CanBeSetChangedAndCleared()
    {
        var userId = await AddUserAsync("alice");
        var session = await CallAsync(s => s.CreateSessionAsync(userId, new SaveSessionRequest
        {
            Date = Today,
            Temperature = Temperature.Cold,
            Humidity = Humidity.Humid,
            Friction = Friction.Poor,
        }));

        var saved = await CallAsync(s => s.GetSessionAsync(userId, session.Id));
        Assert.Equal(
            (Temperature.Cold, Humidity.Humid, Friction.Poor), (saved.Temperature, saved.Humidity, saved.Friction));

        await CallAsync(s => s.UpdateSessionAsync(
            userId, session.Id, new SaveSessionRequest { Date = Today, Temperature = Temperature.Hot }));

        saved = await CallAsync(s => s.GetSessionAsync(userId, session.Id));
        Assert.Equal((Temperature.Hot, null, null), (saved.Temperature, saved.Humidity, saved.Friction));
    }

    [Fact]
    public async Task AnotherUsersLocation_IsNotFound()
    {
        var alice = await AddUserAsync("alice");
        var bob = await AddUserAsync("bob");
        var locationId = await AddLocationAsync(alice, "Secret crag");
        var session = await AddSessionAsync(bob);
        var request = new SaveSessionRequest { Date = Today, LocationId = locationId };
        var newClimb = NewClimb("X");
        newClimb.NewClimb!.LocationId = locationId;

        await Assert.ThrowsAsync<NotFoundException>(() => CallAsync(s => s.CreateSessionAsync(bob, request)));
        await Assert.ThrowsAsync<NotFoundException>(() => CallAsync(s => s.UpdateSessionAsync(bob, session.Id, request)));
        await Assert.ThrowsAsync<NotFoundException>(() => CallAsync(s => s.AddClimbAsync(bob, session.Id, newClimb)));
    }

    [Fact]
    public async Task DeletingAUser_AlsoDeletesTheirLocationsInUse()
    {
        var userId = await AddUserAsync("alice");
        var locationId = await AddLocationAsync(userId, "Castle Hill");
        await CallAsync(s => s.CreateSessionAsync(
            userId, new SaveSessionRequest { Date = Today, LocationId = locationId }));

        using var db = _testDb.CreateContext();
        db.Users.Remove(await db.Users.SingleAsync());
        await db.SaveChangesAsync();

        Assert.Empty(await db.Locations.ToListAsync());
    }

    [Fact]
    public async Task GetSessions_LatestDateFirstWithCounts()
    {
        var userId = await AddUserAsync("alice");
        var newer = await AddSessionAsync(userId);
        var older = await AddSessionAsync(userId, Today.AddDays(-7));
        var sent = await CallAsync(s => s.AddClimbAsync(userId, newer.Id, NewClimb("Sent")));
        await CallAsync(s => s.AddClimbAsync(userId, newer.Id, NewClimb("Tried")));
        await CallAsync(s => s.UpdateSessionClimbAsync(
            userId, sent.Id, new UpdateSessionClimbRequest { Attempts = 1, Sent = true }));

        var sessions = await CallAsync(s => s.GetSessionsAsync(userId));

        Assert.Equal([newer.Id, older.Id], sessions.Select(s => s.Id));
        Assert.Equal((2, 1), (sessions[0].ClimbCount, sessions[0].SentCount));
    }

    [Fact]
    public async Task AddClimb_NewAndExisting_KeepOrderAndSeparateResults()
    {
        var userId = await AddUserAsync("alice");
        var first = await AddSessionAsync(userId);
        var second = await AddSessionAsync(userId);
        var project = await CallAsync(s => s.AddClimbAsync(userId, first.Id, NewClimb("Project", isProject: true)));
        await CallAsync(s => s.AddClimbAsync(userId, first.Id, NewClimb("Warm-up")));

        await CallAsync(s => s.AddClimbAsync(
            userId, second.Id, new AddSessionClimbRequest { ClimbId = project.Climb.Id }));
        await CallAsync(s => s.UpdateSessionClimbAsync(
            userId, project.Id, new UpdateSessionClimbRequest { Attempts = 5, Sent = false, HighPoint = "Last move" }));

        var firstSaved = await CallAsync(s => s.GetSessionAsync(userId, first.Id));
        Assert.Equal(["Project", "Warm-up"], firstSaved.Climbs.Select(c => c.Climb.Name));
        Assert.Equal((5, "Last move"), (firstSaved.Climbs[0].Attempts, firstSaved.Climbs[0].HighPoint));
        Assert.Single(firstSaved.Climbs[0].Blocks);

        var repeated = Assert.Single((await CallAsync(s => s.GetSessionAsync(userId, second.Id))).Climbs);
        Assert.Equal(project.Climb.Id, repeated.Climb.Id);
        Assert.Equal(0, repeated.Attempts);
    }

    [Fact]
    public async Task AddClimb_AlreadyInSession_Throws()
    {
        var userId = await AddUserAsync("alice");
        var session = await AddSessionAsync(userId);
        var climb = await CallAsync(s => s.AddClimbAsync(userId, session.Id, NewClimb("Dyno")));

        await Assert.ThrowsAsync<ClimbAlreadyInSessionException>(() => CallAsync(s =>
            s.AddClimbAsync(userId, session.Id, new AddSessionClimbRequest { ClimbId = climb.Climb.Id })));
    }

    [Fact]
    public async Task Sending_CompletesAProjectAndTakingItBackReopensIt()
    {
        var userId = await AddUserAsync("alice");
        var session = await AddSessionAsync(userId);
        var project = await CallAsync(s => s.AddClimbAsync(userId, session.Id, NewClimb("Project", isProject: true)));
        var other = await CallAsync(s => s.AddClimbAsync(userId, session.Id, NewClimb("Warm-up")));

        Assert.Equal(ProjectStatus.Sent, await SetSentAsync(userId, project.Id, true));
        Assert.Equal(ProjectStatus.Active, await SetSentAsync(userId, project.Id, false));
        Assert.Null(await SetSentAsync(userId, other.Id, true));
    }

    [Fact]
    public async Task ProjectStatus_KeepsAReopeningAndEarlierSends()
    {
        var userId = await AddUserAsync("alice");
        var first = await AddSessionAsync(userId);
        var second = await AddSessionAsync(userId);
        var project = await CallAsync(s => s.AddClimbAsync(userId, first.Id, NewClimb("Project", isProject: true)));
        var repeat = await CallAsync(s => s.AddClimbAsync(
            userId, second.Id, new AddSessionClimbRequest { ClimbId = project.Climb.Id }));
        await SetSentAsync(userId, project.Id, true);
        await SetSentAsync(userId, repeat.Id, true);

        // Still sent in the first session.
        Assert.Equal(ProjectStatus.Sent, await SetSentAsync(userId, repeat.Id, false));

        using (var db = _testDb.CreateContext())
        {
            await new TestMedia().CreateClimbService(db).UpdateProjectStatusAsync(
                userId, project.Climb.Id, new UpdateProjectStatusRequest { ProjectStatus = ProjectStatus.Active });
        }

        // Saving other details of a session it was already sent in.
        Assert.Equal(ProjectStatus.Active, await SetSentAsync(userId, project.Id, true));
    }

    [Fact]
    public async Task DeletingTheOnlySend_ReopensTheProject()
    {
        var userId = await AddUserAsync("alice");
        var sessions = new[] { await AddSessionAsync(userId), await AddSessionAsync(userId), await AddSessionAsync(userId) };
        var first = await CallAsync(s => s.AddClimbAsync(userId, sessions[0].Id, NewClimb("Project", isProject: true)));
        var again = new AddSessionClimbRequest { ClimbId = first.Climb.Id };
        var second = await CallAsync(s => s.AddClimbAsync(userId, sessions[1].Id, again));
        await SetSentAsync(userId, first.Id, true);
        await SetSentAsync(userId, second.Id, true);

        await CallAsync(s => s.DeleteSessionClimbAsync(userId, first.Id));
        Assert.Equal(ProjectStatus.Sent, await GetOnlyClimbStatusAsync()); // still sent in the second session

        await CallAsync(s => s.DeleteSessionAsync(userId, sessions[1].Id));
        Assert.Equal(ProjectStatus.Active, await GetOnlyClimbStatusAsync());

        var third = await CallAsync(s => s.AddClimbAsync(userId, sessions[2].Id, again));
        await SetSentAsync(userId, third.Id, true);
        await CallAsync(s => s.DeleteSessionClimbAsync(userId, third.Id));
        Assert.Equal(ProjectStatus.Active, await GetOnlyClimbStatusAsync());
    }

    private async Task<ProjectStatus?> GetOnlyClimbStatusAsync()
    {
        using var db = _testDb.CreateContext();
        return (await db.Climbs.SingleAsync()).ProjectStatus;
    }

    private async Task<ProjectStatus?> SetSentAsync(int userId, int sessionClimbId, bool sent)
    {
        var updated = await CallAsync(s => s.UpdateSessionClimbAsync(
            userId, sessionClimbId, new UpdateSessionClimbRequest { Attempts = 1, Sent = sent }));
        Assert.Equal(sent, updated.Sent);
        return updated.Climb.ProjectStatus;
    }

    [Fact]
    public async Task Blocks_StayWithTheirClimbAndMoveToTheEnd()
    {
        var userId = await AddUserAsync("alice");
        var session = await AddSessionAsync(userId);
        var climb = await CallAsync(s => s.AddClimbAsync(userId, session.Id, NewClimb("Dyno")));
        var general = session.Blocks[0].Id;
        await CallAsync(s => s.CreateBlockAsync(
            userId, session.Id, new SaveBlockRequest { SessionClimbId = climb.Id, Text = "Second" }));

        await CallAsync(s => s.UpdateBlockAsync(
            userId, general, new SaveBlockRequest { SessionClimbId = climb.Id, Text = "Moved" }));

        var saved = await CallAsync(s => s.GetSessionAsync(userId, session.Id));
        Assert.Empty(saved.Blocks);
        Assert.Equal(["", "Second", "Moved"], saved.Climbs[0].Blocks.Select(b => b.Text));
    }

    [Fact]
    public async Task Block_CannotBeTiedToAClimbInAnotherSession()
    {
        var userId = await AddUserAsync("alice");
        var session = await AddSessionAsync(userId);
        var other = await AddSessionAsync(userId);
        var otherClimb = await CallAsync(s => s.AddClimbAsync(userId, other.Id, NewClimb("Dyno")));
        var request = new SaveBlockRequest { SessionClimbId = otherClimb.Id, Text = "x" };

        await Assert.ThrowsAsync<NotFoundException>(() => CallAsync(s => s.CreateBlockAsync(userId, session.Id, request)));
        await Assert.ThrowsAsync<NotFoundException>(() => CallAsync(s => s.UpdateBlockAsync(userId, session.Blocks[0].Id, request)));
    }

    [Fact]
    public async Task Deleting_RemovesNotesButKeepsClimbs()
    {
        var userId = await AddUserAsync("alice");
        var session = await AddSessionAsync(userId);
        var removed = await CallAsync(s => s.AddClimbAsync(userId, session.Id, NewClimb("Removed")));
        await CallAsync(s => s.AddClimbAsync(userId, session.Id, NewClimb("Kept until the end")));

        await CallAsync(s => s.DeleteSessionClimbAsync(userId, removed.Id));
        var afterRemoval = await CallAsync(s => s.GetSessionAsync(userId, session.Id));
        Assert.Equal("Kept until the end", Assert.Single(afterRemoval.Climbs).Climb.Name);

        await CallAsync(s => s.DeleteSessionAsync(userId, session.Id));

        using var db = _testDb.CreateContext();
        Assert.Equal(0, await db.Sessions.CountAsync());
        Assert.Equal(0, await db.SessionClimbs.CountAsync());
        Assert.Equal(0, await db.Blocks.CountAsync());
        Assert.Equal(2, await db.Climbs.CountAsync());
    }

    [Fact]
    public async Task Database_AllowsDeletingAUserButNotAClimbWithHistory()
    {
        var userId = await AddUserAsync("alice");
        var session = await AddSessionAsync(userId);
        var entry = await CallAsync(s => s.AddClimbAsync(userId, session.Id, NewClimb("Dyno")));

        using var db = _testDb.CreateContext();
        // Its beta map goes too. Nodes need a photo, which has to be deleted before the user anyway.
        var now = DateTime.UtcNow;
        db.BetaMapVersions.Add(new BetaMapVersion
        {
            ClimbId = entry.Climb.Id, SessionClimbId = entry.Id, Revision = 1, CreatedAt = now, UpdatedAt = now,
        });
        await db.SaveChangesAsync();
        await Assert.ThrowsAnyAsync<Exception>(() => db.Climbs.ExecuteDeleteAsync());
        await db.Users.ExecuteDeleteAsync();

        Assert.Equal(0, await db.BetaMapVersions.CountAsync());
        Assert.Equal(0, await db.Climbs.CountAsync());
        Assert.Equal(0, await db.Sessions.CountAsync());
    }

    [Fact]
    public async Task AnotherUsersRecords_AreNotFound()
    {
        var alice = await AddUserAsync("alice");
        var bob = await AddUserAsync("bob");
        var session = await AddSessionAsync(alice);
        var climb = await CallAsync(s => s.AddClimbAsync(alice, session.Id, NewClimb("Secret")));
        var bobs = await AddSessionAsync(bob);
        var details = new SaveSessionRequest { Date = Today };
        var result = new UpdateSessionClimbRequest { Attempts = 1, Sent = true };
        var note = new SaveBlockRequest { Text = "x" };

        Assert.Equal(bobs.Id, Assert.Single(await CallAsync(s => s.GetSessionsAsync(bob))).Id);
        var calls = new Func<SessionService, Task>[]
        {
            s => s.GetSessionAsync(bob, session.Id),
            s => s.UpdateSessionAsync(bob, session.Id, details),
            s => s.DeleteSessionAsync(bob, session.Id),
            s => s.AddClimbAsync(bob, session.Id, NewClimb("Mine")),
            s => s.AddClimbAsync(bob, bobs.Id, new AddSessionClimbRequest { ClimbId = climb.Climb.Id }),
            s => s.UpdateSessionClimbAsync(bob, climb.Id, result),
            s => s.DeleteSessionClimbAsync(bob, climb.Id),
            s => s.CreateBlockAsync(bob, session.Id, note),
            s => s.UpdateBlockAsync(bob, session.Blocks[0].Id, note),
            s => s.DeleteBlockAsync(bob, session.Blocks[0].Id),
        };
        foreach (var call in calls)
        {
            await Assert.ThrowsAsync<NotFoundException>(() => CallAsync(call));
        }
    }

    [Fact]
    public async Task UnknownUser_ThrowsUserNotFound()
    {
        await Assert.ThrowsAsync<UserNotFoundException>(() => CallAsync(s => s.GetSessionsAsync(999)));
        await Assert.ThrowsAsync<UserNotFoundException>(() => AddSessionAsync(999));
        await Assert.ThrowsAsync<UserNotFoundException>(() => CallAsync(s => s.DeleteBlockAsync(999, 1)));
    }
}
