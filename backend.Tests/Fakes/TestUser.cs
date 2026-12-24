using Ascend.Api.Models;

namespace Ascend.Api.Tests.Fakes;

public static class TestUser
{
    // A user the database accepts, for tests that add one directly instead of signing up.
    public static User Create(string username)
    {
        var email = EmailOf(username);
        return new User
        {
            UserName = username,
            NormalizedUserName = username.ToUpperInvariant(),
            Email = email,
            NormalizedEmail = email.ToUpperInvariant(),
            PasswordHash = "hash",
            SecurityStamp = Guid.NewGuid().ToString(),
        };
    }

    public static string EmailOf(string username) => $"{username}@example.com";
}
