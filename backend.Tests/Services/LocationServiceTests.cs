using Ascend.Api.Dtos.Locations;
using Ascend.Api.Exceptions;
using Ascend.Api.Models;
using Ascend.Api.Services;
using Ascend.Api.Tests.Fakes;

namespace Ascend.Api.Tests.Services;

public sealed class LocationServiceTests : IDisposable
{
    private readonly TestDb _testDb = new();

    public void Dispose() => _testDb.Dispose();

    private async Task<int> AddUserAsync(string username)
    {
        using var db = _testDb.CreateContext();
        var user = new User { Username = username, PasswordHash = "hash" };
        db.Users.Add(user);
        await db.SaveChangesAsync();
        return user.Id;
    }

    private async Task<LocationResponse> AddAsync(int userId, string name)
    {
        using var db = _testDb.CreateContext();
        return await new LocationService(db).AddLocationAsync(userId, new SaveLocationRequest { Name = name });
    }

    private async Task<IReadOnlyList<LocationResponse>> GetAsync(int userId)
    {
        using var db = _testDb.CreateContext();
        return await new LocationService(db).GetLocationsAsync(userId);
    }

    [Fact]
    public async Task GetLocations_ReturnsOnlyTheUsersOwnByName()
    {
        var alice = await AddUserAsync("alice");
        var bob = await AddUserAsync("bob");
        await AddAsync(alice, "Paynes Ford");
        await AddAsync(alice, "castle hill");
        await AddAsync(bob, "Castle Hill");

        Assert.Equal(["castle hill", "Paynes Ford"], (await GetAsync(alice)).Select(l => l.Name));
        Assert.Equal(["Castle Hill"], (await GetAsync(bob)).Select(l => l.Name));
    }

    [Fact]
    public async Task AddLocation_NameAlreadyThere_ReturnsTheExistingOne()
    {
        var userId = await AddUserAsync("alice");
        var first = await AddAsync(userId, "Castle Hill");

        var again = await AddAsync(userId, " castle hill ");

        Assert.Equivalent(first, again);
        Assert.Single(await GetAsync(userId));
    }

    [Fact]
    public async Task AddLocation_IgnoresCaseButNotAccents()
    {
        var userId = await AddUserAsync("alice");
        var accented = await AddAsync(userId, "École");

        var otherCase = await AddAsync(userId, "éCOLE");
        var unaccented = await AddAsync(userId, "Ecole");

        Assert.Equal(accented.Id, otherCase.Id);
        Assert.NotEqual(accented.Id, unaccented.Id);
        Assert.Equal(2, (await GetAsync(userId)).Count);
    }

    [Fact]
    public async Task AddLocation_SameNameAddedMeanwhile_ReturnsThatOne()
    {
        var userId = await AddUserAsync("alice");
        using var db = _testDb.CreateContext();
        var winner = new Location { UserId = userId, Name = "Castle Hill" };
        // Another request adds it after the service's lookup but just before its insert.
        db.SavingChanges += (_, _) =>
        {
            using var other = _testDb.CreateContext();
            other.Locations.Add(winner);
            other.SaveChanges();
        };

        var result = await new LocationService(db).AddLocationAsync(
            userId, new SaveLocationRequest { Name = "castle hill" });

        Assert.NotEqual(0, winner.Id); // the other request really did run
        Assert.Equal(winner.Id, result.Id);
        Assert.Equal("Castle Hill", result.Name);
        Assert.Single(await GetAsync(userId));
    }

    private async Task<LocationResponse> RenameAsync(int userId, int locationId, string name)
    {
        using var db = _testDb.CreateContext();
        return await new LocationService(db).RenameLocationAsync(
            userId, locationId, new SaveLocationRequest { Name = name });
    }

    [Fact]
    public async Task RenameLocation_ChangesTheNameUnlessAnotherHasIt()
    {
        var userId = await AddUserAsync("alice");
        var location = await AddAsync(userId, "castle hil");
        await AddAsync(userId, "Paynes Ford");

        await RenameAsync(userId, location.Id, "castle hill");
        await RenameAsync(userId, location.Id, "Castle Hill"); // only the case differs from its own name

        Assert.Equal(["Castle Hill", "Paynes Ford"], (await GetAsync(userId)).Select(l => l.Name));
        await Assert.ThrowsAsync<LocationNameTakenException>(() => RenameAsync(userId, location.Id, "PAYNES FORD"));
    }

    [Fact]
    public async Task RenameLocation_AnotherUsers_IsNotFound()
    {
        var alice = await AddUserAsync("alice");
        var bob = await AddUserAsync("bob");
        var location = await AddAsync(alice, "Secret crag");

        await Assert.ThrowsAsync<NotFoundException>(() => RenameAsync(bob, location.Id, "Mine"));
    }

    [Fact]
    public async Task EveryMethod_UnknownUser_ThrowsUserNotFound()
    {
        await Assert.ThrowsAsync<UserNotFoundException>(() => GetAsync(999));
        await Assert.ThrowsAsync<UserNotFoundException>(() => AddAsync(999, "X"));
        await Assert.ThrowsAsync<UserNotFoundException>(() => RenameAsync(999, 1, "X"));
    }
}
