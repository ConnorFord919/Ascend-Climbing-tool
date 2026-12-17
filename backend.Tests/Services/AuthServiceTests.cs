using Ascend.Api.Data;
using Ascend.Api.Dtos.Auth;
using Ascend.Api.Exceptions;
using Ascend.Api.Models;
using Ascend.Api.Services;
using Ascend.Api.Tests.Fakes;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Ascend.Api.Tests.Services;

public sealed class AuthServiceTests : IDisposable
{
    private const string Password = "password123";

    private readonly TestDb _testDb = new();
    private readonly PasswordHasher<User> _hasher = new();

    public void Dispose() => _testDb.Dispose();

    private AuthService CreateService(AppDbContext db) => new(db, _hasher, new FakeTokenService());

    private async Task RegisterAsync(string username)
    {
        using var db = _testDb.CreateContext();
        await CreateService(db).RegisterAsync(new RegisterRequest { Username = username, Password = Password });
    }

    [Fact]
    public async Task Register_NewUser_StoresVerifiableHashNotPlaintext()
    {
        await RegisterAsync("alice");

        using var db = _testDb.CreateContext();
        var user = await db.Users.SingleAsync();
        Assert.Equal("alice", user.Username);
        Assert.NotEqual(Password, user.PasswordHash);
        Assert.Equal(PasswordVerificationResult.Success, _hasher.VerifyHashedPassword(user, user.PasswordHash, Password));
    }

    [Fact]
    public async Task Register_DuplicateUsername_ThrowsUsernameTaken()
    {
        await RegisterAsync("alice");

        await Assert.ThrowsAsync<UsernameTakenException>(() => RegisterAsync("alice"));
    }

    [Fact]
    public async Task Register_UsernamesAreCaseSensitive()
    {
        await RegisterAsync("alice");
        await RegisterAsync("Alice");

        using var db = _testDb.CreateContext();
        Assert.Equal(2, await db.Users.CountAsync());
    }

    [Fact]
    public async Task Login_CorrectPassword_ReturnsUserAndToken()
    {
        await RegisterAsync("alice");

        using var db = _testDb.CreateContext();
        var response = await CreateService(db).LoginAsync(new LoginRequest { Username = "alice", Password = Password });

        Assert.Equal("alice", response.Username);
        Assert.Equal($"fake-token-for-{response.Id}", response.Token);
    }

    [Fact]
    public async Task Login_WrongPasswordAndUnknownUser_FailIdentically()
    {
        await RegisterAsync("alice");
        using var db = _testDb.CreateContext();
        var service = CreateService(db);

        var wrongPassword = await Assert.ThrowsAsync<InvalidCredentialsException>(
            () => service.LoginAsync(new LoginRequest { Username = "alice", Password = "wrong-password" }));
        var unknownUser = await Assert.ThrowsAsync<InvalidCredentialsException>(
            () => service.LoginAsync(new LoginRequest { Username = "nobody", Password = Password }));

        // Same type (checked above) and same message: nothing reveals whether the username exists.
        Assert.Equal(wrongPassword.Message, unknownUser.Message);
    }

    [Fact]
    public async Task Login_OutdatedHash_IsRehashedAndSaved()
    {
        // Store a user whose hash uses fewer iterations than the hasher's current default.
        var weakHasher = new PasswordHasher<User>(Options.Create(new PasswordHasherOptions { IterationCount = 10_000 }));
        string oldHash;
        using (var db = _testDb.CreateContext())
        {
            var user = new User { Username = "legacy" };
            user.PasswordHash = oldHash = weakHasher.HashPassword(user, Password);
            db.Users.Add(user);
            await db.SaveChangesAsync();
        }

        using (var db = _testDb.CreateContext())
        {
            await CreateService(db).LoginAsync(new LoginRequest { Username = "legacy", Password = Password });
        }

        using (var db = _testDb.CreateContext())
        {
            var user = await db.Users.SingleAsync();
            Assert.NotEqual(oldHash, user.PasswordHash);
            Assert.Equal(PasswordVerificationResult.Success, _hasher.VerifyHashedPassword(user, user.PasswordHash, Password));
        }
    }

    [Fact]
    public async Task GetCurrentUser_ExistingId_ReturnsUser()
    {
        await RegisterAsync("alice");
        using var db = _testDb.CreateContext();
        var id = (await db.Users.SingleAsync()).Id;

        var response = await CreateService(db).GetCurrentUserAsync(id);

        Assert.Equal(id, response.Id);
        Assert.Equal("alice", response.Username);
    }

    [Fact]
    public async Task GetCurrentUser_UnknownId_ThrowsUserNotFound()
    {
        using var db = _testDb.CreateContext();

        await Assert.ThrowsAsync<UserNotFoundException>(() => CreateService(db).GetCurrentUserAsync(999));
    }
}
