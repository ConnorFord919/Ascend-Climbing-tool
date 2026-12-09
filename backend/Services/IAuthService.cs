using Ascend.Api.Dtos.Auth;

namespace Ascend.Api.Services;

public interface IAuthService
{
    /// <exception cref="Exceptions.UsernameTakenException">The username is already registered.</exception>
    Task<RegisterResponse> RegisterAsync(RegisterRequest request);

    /// <exception cref="Exceptions.InvalidCredentialsException">Unknown username or wrong password (deliberately indistinguishable).</exception>
    Task<LoginResponse> LoginAsync(LoginRequest request);
}
