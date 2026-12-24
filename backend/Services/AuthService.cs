using Ascend.Api.Auth;
using Ascend.Api.Dtos.Auth;
using Ascend.Api.Exceptions;
using Ascend.Api.Models;
using Microsoft.AspNetCore.Identity;

namespace Ascend.Api.Services;

public class AuthService : IAuthService
{
    // Precomputed PasswordHasher V3 hash (HMAC-SHA512, 100,000 iterations, 16-byte
    // salt) of a random, discarded password. Verified against when there is no password to
    // check, so that path costs the same as a real verification. It's a constant, not
    // computed per request, so that path doesn't pay for an extra HashPassword.
    // If the hasher's default iteration count ever changes, regenerate this so the
    // cost still matches real user hashes.
    private const string DummyPasswordHash =
        "AQAAAAIAAYagAAAAEPVzX09BkJTRGRoUkc9nOZcDYwK5W2bOXb/9pahhdCrlGbC22Gx4eOt359hkUyP9iQ==";
    private static readonly User DummyUser = new();

    private readonly UserManager<User> _userManager;
    private readonly SignInManager<User> _signInManager;

    public AuthService(UserManager<User> userManager, SignInManager<User> signInManager)
    {
        _userManager = userManager;
        _signInManager = signInManager;
    }

    public async Task<RegisterResponse> RegisterAsync(RegisterRequest request)
    {
        var user = new User { UserName = request.Username, Email = request.Email };
        await IdentityErrors.ThrowIfFailedAsync(() => _userManager.CreateAsync(user, request.Password));
        await _signInManager.SignInAsync(user, isPersistent: true);

        // Id is assigned by the database on insert.
        return new RegisterResponse
        {
            Id = user.Id,
            Username = user.UserName,
        };
    }

    public async Task<LoginResponse> LoginAsync(LoginRequest request)
    {
        // Usernames can't contain @, so this is never ambiguous.
        var login = request.Login.Trim();
        var user = login.Contains('@')
            ? await _userManager.FindByEmailAsync(login)
            : await _userManager.FindByNameAsync(login);

        // Identity refuses these without checking a password, which would be noticeably faster.
        // Do the same hashing work a real login would, then fail identically.
        if (user?.PasswordHash is null || await _userManager.IsLockedOutAsync(user))
        {
            _userManager.PasswordHasher.VerifyHashedPassword(DummyUser, DummyPasswordHash, request.Password);
            throw new InvalidCredentialsException();
        }

        // Also counts failures towards a lockout, and re-hashes outdated password hashes.
        var result = await _signInManager.PasswordSignInAsync(
            user, request.Password, isPersistent: true, lockoutOnFailure: true);
        if (!result.Succeeded)
        {
            throw new InvalidCredentialsException();
        }

        return new LoginResponse
        {
            Id = user.Id,
            Username = user.UserName!,
        };
    }

    public Task LogoutAsync() => _signInManager.SignOutAsync();

    public async Task LogOutEverywhereAsync(int userId)
    {
        var user = await _userManager.FindByIdAsync(userId.ToString()) ?? throw new UserNotFoundException();

        // Every cookie holds the stamp from when it was issued, so this makes them all invalid.
        var result = await _userManager.UpdateSecurityStampAsync(user);
        if (!result.Succeeded)
        {
            // Never report success while other devices are still signed in.
            throw new InvalidOperationException("Could not sign the user out everywhere.");
        }

        await _signInManager.SignOutAsync();
    }
}
