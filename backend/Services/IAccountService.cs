using Ascend.Api.Dtos.Account;

namespace Ascend.Api.Services;

// Every method throws Exceptions.UserNotFoundException if no user has the given id
// (e.g. deleted after the token was issued).
public interface IAccountService
{
    Task<AccountResponse> GetAccountAsync(int userId);

    /// <exception cref="Exceptions.UsernameTakenException">Another user already has the new username.</exception>
    Task<IdentityResponse> UpdateIdentityAsync(int userId, UpdateIdentityRequest request);

    Task<ProfileResponse> UpdateProfileAsync(int userId, UpdateProfileRequest request);

    Task<PreferencesResponse> UpdatePreferencesAsync(int userId, UpdatePreferencesRequest request);
}
