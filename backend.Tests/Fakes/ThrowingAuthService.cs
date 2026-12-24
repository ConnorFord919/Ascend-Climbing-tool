using Ascend.Api.Dtos.Auth;
using Ascend.Api.Services;

namespace Ascend.Api.Tests.Fakes;

// Makes every IAuthService call throw the given exception, so controller tests
// can check how each exception is mapped to an HTTP status.
public class ThrowingAuthService : IAuthService
{
    private readonly Exception _exception;

    public ThrowingAuthService(Exception exception)
    {
        _exception = exception;
    }

    public Task<RegisterResponse> RegisterAsync(RegisterRequest request) => throw _exception;

    public Task<LoginResponse> LoginAsync(LoginRequest request) => throw _exception;

    public Task LogoutAsync() => throw _exception;

    public Task LogOutEverywhereAsync(int userId) => throw _exception;
}
