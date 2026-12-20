using Ascend.Api.Dtos.Account;
using Ascend.Api.Services;

namespace Ascend.Api.Tests.Fakes;

// Makes every IAccountService call throw the given exception, so controller tests
// can check how each exception is mapped to an HTTP status.
public class ThrowingAccountService : IAccountService
{
    private readonly Exception _exception;

    public ThrowingAccountService(Exception exception)
    {
        _exception = exception;
    }

    public Task<AccountResponse> GetAccountAsync(int userId) => throw _exception;

    public Task<IdentityResponse> UpdateIdentityAsync(int userId, UpdateIdentityRequest request) => throw _exception;

    public Task<ProfileResponse> UpdateProfileAsync(int userId, UpdateProfileRequest request) => throw _exception;

    public Task<PreferencesResponse> UpdatePreferencesAsync(int userId, UpdatePreferencesRequest request) => throw _exception;
}
