using Ascend.Api.Dtos.Auth;

namespace Ascend.Api.Services;

public interface IAuthService
{
    /// <summary>Creates an account and signs the user in to it.</summary>
    /// <exception cref="Exceptions.UsernameTakenException">The username is already registered.</exception>
    /// <exception cref="Exceptions.EmailTakenException">The email is already registered.</exception>
    Task<RegisterResponse> RegisterAsync(RegisterRequest request);

    /// <exception cref="Exceptions.InvalidCredentialsException">Unknown user, wrong password or locked account (deliberately indistinguishable).</exception>
    Task<LoginResponse> LoginAsync(LoginRequest request);

    /// <summary>Signs out this browser only. Harmless if nobody is signed in.</summary>
    Task LogoutAsync();

    /// <summary>Signs out this browser and every other device.</summary>
    /// <exception cref="Exceptions.UserNotFoundException">The user was deleted after signing in.</exception>
    Task LogOutEverywhereAsync(int userId);
}
