using Ascend.Api.Dtos.Account;
using Ascend.Api.Exceptions;
using Ascend.Api.Models;
using Ascend.Api.Services;
using Ascend.Api.Tests.Fakes;

namespace Ascend.Api.Tests.Services;

public sealed class AccountServiceTests : IDisposable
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

    // Runs each call on its own context, like separate requests.
    private async Task<T> CallAsync<T>(Func<AccountService, Task<T>> call)
    {
        using var db = _testDb.CreateContext();
        return await call(new AccountService(db));
    }

    [Fact]
    public async Task GetAccount_NewUser_HasBlankDetailsAndDefaultPreferences()
    {
        var id = await AddUserAsync("alice");

        var account = await CallAsync(s => s.GetAccountAsync(id));

        Assert.Equal(id, account.Identity.Id);
        Assert.Equal("alice", account.Identity.Username);
        Assert.Null(account.Identity.Email);
        Assert.Equivalent(new ProfileResponse(), account.Profile);
        Assert.Equivalent(
            new PreferencesResponse
            {
                IsProfilePublic = true,
                SportGradeSystem = SportGradeSystem.French,
                BoulderGradeSystem = BoulderGradeSystem.VScale,
                ProjectsPrivateByDefault = false,
                UnitSystem = UnitSystem.Metric,
            },
            account.Preferences);
    }

    [Fact]
    public async Task EveryMethod_UnknownId_ThrowsUserNotFound()
    {
        await Assert.ThrowsAsync<UserNotFoundException>(() => CallAsync(s => s.GetAccountAsync(999)));
        await Assert.ThrowsAsync<UserNotFoundException>(() => CallAsync(s => s.UpdateIdentityAsync(999, new())));
        await Assert.ThrowsAsync<UserNotFoundException>(() => CallAsync(s => s.UpdateProfileAsync(999, new())));
        await Assert.ThrowsAsync<UserNotFoundException>(() => CallAsync(s => s.UpdatePreferencesAsync(999, new())));
    }

    [Fact]
    public async Task UpdateIdentity_SavesUsernameAndEmail()
    {
        var id = await AddUserAsync("alice");

        await CallAsync(s => s.UpdateIdentityAsync(id, new() { Username = "alicia", Email = "a@example.com" }));

        var identity = (await CallAsync(s => s.GetAccountAsync(id))).Identity;
        Assert.Equal("alicia", identity.Username);
        Assert.Equal("a@example.com", identity.Email);
    }

    [Fact]
    public async Task UpdateIdentity_KeepingOwnUsername_CanClearEmail()
    {
        var id = await AddUserAsync("alice");
        await CallAsync(s => s.UpdateIdentityAsync(id, new() { Username = "alice", Email = "a@example.com" }));

        var identity = await CallAsync(s => s.UpdateIdentityAsync(id, new() { Username = "alice", Email = "" }));

        Assert.Null(identity.Email);
    }

    [Fact]
    public async Task UpdateIdentity_UsernameOfAnotherUser_ThrowsAndChangesNothing()
    {
        var id = await AddUserAsync("alice");
        await AddUserAsync("bob");

        await Assert.ThrowsAsync<UsernameTakenException>(
            () => CallAsync(s => s.UpdateIdentityAsync(id, new() { Username = "bob", Email = "a@example.com" })));

        var identity = (await CallAsync(s => s.GetAccountAsync(id))).Identity;
        Assert.Equal("alice", identity.Username);
        Assert.Null(identity.Email);
    }

    [Fact]
    public async Task UpdateProfile_SavesEveryField_AndOmittedFieldsAreCleared()
    {
        var id = await AddUserAsync("alice");
        var request = new UpdateProfileRequest
        {
            HeightCm = 170.5,
            WingspanCm = 175,
            HardestSportSend = "5.12a",
            HardestBoulderSend = "6A+",
            ClimbsTrad = true,
            ClimbsSport = true,
            ClimbsBoulder = true,
            ClimbingSinceYear = 2019,
        };

        await CallAsync(s => s.UpdateProfileAsync(id, request));
        Assert.Equivalent(request, (await CallAsync(s => s.GetAccountAsync(id))).Profile, strict: true);

        await CallAsync(s => s.UpdateProfileAsync(id, new()));
        Assert.Equivalent(new ProfileResponse(), (await CallAsync(s => s.GetAccountAsync(id))).Profile);
    }

    [Fact]
    public async Task UpdatePreferences_SavesEveryField_AndCanReturnToDefaults()
    {
        var id = await AddUserAsync("alice");
        var changed = new UpdatePreferencesRequest
        {
            IsProfilePublic = false,
            SportGradeSystem = SportGradeSystem.Ewbank,
            BoulderGradeSystem = BoulderGradeSystem.Font,
            ProjectsPrivateByDefault = true,
            UnitSystem = UnitSystem.Imperial,
        };
        var defaults = new UpdatePreferencesRequest
        {
            IsProfilePublic = true,
            SportGradeSystem = SportGradeSystem.French,
            BoulderGradeSystem = BoulderGradeSystem.VScale,
            ProjectsPrivateByDefault = false,
            UnitSystem = UnitSystem.Metric,
        };

        foreach (var request in new[] { changed, defaults })
        {
            await CallAsync(s => s.UpdatePreferencesAsync(id, request));
            Assert.Equivalent(request, (await CallAsync(s => s.GetAccountAsync(id))).Preferences, strict: true);
        }
    }
}
