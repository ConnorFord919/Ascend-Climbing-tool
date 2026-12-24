using Ascend.Api.Auth;
using Ascend.Api.Data;
using Ascend.Api.Dtos.Account;
using Ascend.Api.Exceptions;
using Ascend.Api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Ascend.Api.Services;

public class AccountService : IAccountService
{
    private readonly AppDbContext _db;
    private readonly UserManager<User> _userManager;

    public AccountService(AppDbContext db, UserManager<User> userManager)
    {
        _db = db;
        _userManager = userManager;
    }

    public async Task<AccountResponse> GetAccountAsync(int userId)
    {
        var user = await FindUserAsync(_db.Users.AsNoTracking(), userId);

        return new AccountResponse
        {
            Identity = ToResponse(user),
            Profile = ToResponse(user.Profile),
            Preferences = ToResponse(user.Preferences),
        };
    }

    public async Task<IdentityResponse> UpdateIdentityAsync(int userId, UpdateIdentityRequest request)
    {
        var user = await FindUserAsync(_db.Users, userId);

        if (!string.Equals(user.Email, request.Email, StringComparison.OrdinalIgnoreCase))
        {
            user.EmailConfirmed = false;
        }

        // Set directly and saved once. SetUserNameAsync and SetEmailAsync would save each on its
        // own, and would also sign the user out everywhere.
        user.UserName = request.Username;
        user.Email = request.Email;
        await IdentityErrors.ThrowIfFailedAsync(() => _userManager.UpdateAsync(user));

        return ToResponse(user);
    }

    public async Task<ProfileResponse> UpdateProfileAsync(int userId, UpdateProfileRequest request)
    {
        var user = await FindUserAsync(_db.Users, userId);

        var profile = user.Profile;
        profile.HeightCm = request.HeightCm;
        profile.WingspanCm = request.WingspanCm;
        profile.HardestSportSend = request.HardestSportSend;
        profile.HardestBoulderSend = request.HardestBoulderSend;
        profile.ClimbsTrad = request.ClimbsTrad;
        profile.ClimbsSport = request.ClimbsSport;
        profile.ClimbsBoulder = request.ClimbsBoulder;
        profile.ClimbingSinceYear = request.ClimbingSinceYear;
        await _db.SaveChangesAsync();

        return ToResponse(profile);
    }

    public async Task<PreferencesResponse> UpdatePreferencesAsync(int userId, UpdatePreferencesRequest request)
    {
        var user = await FindUserAsync(_db.Users, userId);

        // [Required] on the request guarantees every value is present.
        var preferences = user.Preferences;
        preferences.IsProfilePublic = request.IsProfilePublic!.Value;
        preferences.SportGradeSystem = request.SportGradeSystem!.Value;
        preferences.BoulderGradeSystem = request.BoulderGradeSystem!.Value;
        preferences.ProjectsPrivateByDefault = request.ProjectsPrivateByDefault!.Value;
        preferences.UnitSystem = request.UnitSystem!.Value;
        await _db.SaveChangesAsync();

        return ToResponse(preferences);
    }

    private static async Task<User> FindUserAsync(IQueryable<User> users, int userId) =>
        await users.FirstOrDefaultAsync(u => u.Id == userId) ?? throw new UserNotFoundException();

    private static IdentityResponse ToResponse(User user) => new()
    {
        Id = user.Id,
        Username = user.UserName!,
        Email = user.Email!,
    };

    private static ProfileResponse ToResponse(UserProfile profile) => new()
    {
        HeightCm = profile.HeightCm,
        WingspanCm = profile.WingspanCm,
        HardestSportSend = profile.HardestSportSend,
        HardestBoulderSend = profile.HardestBoulderSend,
        ClimbsTrad = profile.ClimbsTrad,
        ClimbsSport = profile.ClimbsSport,
        ClimbsBoulder = profile.ClimbsBoulder,
        ClimbingSinceYear = profile.ClimbingSinceYear,
    };

    private static PreferencesResponse ToResponse(UserPreferences preferences) => new()
    {
        IsProfilePublic = preferences.IsProfilePublic,
        SportGradeSystem = preferences.SportGradeSystem,
        BoulderGradeSystem = preferences.BoulderGradeSystem,
        ProjectsPrivateByDefault = preferences.ProjectsPrivateByDefault,
        UnitSystem = preferences.UnitSystem,
    };
}
