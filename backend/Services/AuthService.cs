using Ascend.Api.Data;
using Ascend.Api.Dtos.Auth;
using Ascend.Api.Exceptions;
using Ascend.Api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace Ascend.Api.Services;

public class AuthService : IAuthService
{
    // SQLite extended error code for a UNIQUE constraint violation.
    private const int SqliteConstraintUnique = 2067;

    // Precomputed PasswordHasher V3 hash (HMAC-SHA512, 100,000 iterations, 16-byte
    // salt) of a random, discarded password. Verified against when a username isn't
    // found, so that path costs the same as a real verification. It's a constant, not
    // computed per request, so the miss path doesn't pay for an extra HashPassword.
    // If the hasher's default iteration count ever changes, regenerate this so the
    // cost still matches real user hashes.
    private const string DummyPasswordHash =
        "AQAAAAIAAYagAAAAEPVzX09BkJTRGRoUkc9nOZcDYwK5W2bOXb/9pahhdCrlGbC22Gx4eOt359hkUyP9iQ==";
    private static readonly User DummyUser = new();

    private readonly AppDbContext _db;
    private readonly IPasswordHasher<User> _passwordHasher;
    private readonly ITokenService _tokenService;

    public AuthService(AppDbContext db, IPasswordHasher<User> passwordHasher, ITokenService tokenService)
    {
        _db = db;
        _passwordHasher = passwordHasher;
        _tokenService = tokenService;
    }

    public async Task<RegisterResponse> RegisterAsync(RegisterRequest request)
    {
        // Cheap early exit so a duplicate doesn't pay the hashing cost.
        if (await _db.Users.AnyAsync(u => u.Username == request.Username))
        {
            throw new UsernameTakenException();
        }

        var user = new User { Username = request.Username };
        user.PasswordHash = _passwordHasher.HashPassword(user, request.Password);

        _db.Users.Add(user);
        try
        {
            await _db.SaveChangesAsync();
        }
        catch (DbUpdateException ex)
            when (ex.InnerException is SqliteException { SqliteExtendedErrorCode: SqliteConstraintUnique })
        {
            // Another request registered the same name between our AnyAsync check
            // and this insert; the unique index rejected it.
            throw new UsernameTakenException();
        }

        // Id is assigned by the database on insert.
        return new RegisterResponse
        {
            Id = user.Id,
            Username = user.Username,
        };
    }

    public async Task<LoginResponse> LoginAsync(LoginRequest request)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Username == request.Username);

        if (user is null)
        {
            // Do the same hashing work a real login would, then fail identically.
            // The result is ignored: an unknown user fails no matter what.
            _passwordHasher.VerifyHashedPassword(DummyUser, DummyPasswordHash, request.Password);
            throw new InvalidCredentialsException();
        }

        var result = _passwordHasher.VerifyHashedPassword(user, user.PasswordHash, request.Password);

        switch (result)
        {
            case PasswordVerificationResult.Success:
                break;

            case PasswordVerificationResult.SuccessRehashNeeded:
                // Correct password, but the hash uses outdated parameters. Re-hash
                // with current ones while the plaintext is available, then proceed.
                user.PasswordHash = _passwordHasher.HashPassword(user, request.Password);
                await _db.SaveChangesAsync();
                break;

            default: // PasswordVerificationResult.Failed, or any future value: fail closed.
                throw new InvalidCredentialsException();
        }

        return new LoginResponse
        {
            Id = user.Id,
            Username = user.Username,
            Token = _tokenService.CreateToken(user),
        };
    }

    public async Task<CurrentUserResponse> GetCurrentUserAsync(int userId)
    {
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new UserNotFoundException();

        return new CurrentUserResponse
        {
            Id = user.Id,
            Username = user.Username,
        };
    }
}
