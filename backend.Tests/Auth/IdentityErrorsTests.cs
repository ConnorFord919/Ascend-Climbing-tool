using Ascend.Api.Auth;
using Ascend.Api.Exceptions;
using Ascend.Api.Tests.Fakes;
using Microsoft.AspNetCore.Identity;

namespace Ascend.Api.Tests.Auth;

public sealed class IdentityErrorsTests : IDisposable
{
    private readonly TestDb _testDb = new();

    public void Dispose() => _testDb.Dispose();

    // Two sign-ups at once can both pass Identity's own check. Saving without that check gives
    // the same result: only the database's unique indexes are left to refuse the second.
    [Theory]
    [InlineData("ALICE", "other@example.com", typeof(UsernameTakenException))]
    [InlineData("other", "ALICE@example.com", typeof(EmailTakenException))]
    public async Task TakenBetweenTheCheckAndTheSave_IsReportedAsTaken(string username, string email, Type expected)
    {
        using var db = _testDb.CreateContext();
        db.Users.Add(TestUser.Create("alice"));
        await db.SaveChangesAsync();
        var second = TestUser.Create(username);
        second.Email = email;
        second.NormalizedEmail = email.ToUpperInvariant();

        await Assert.ThrowsAsync(expected, () => IdentityErrors.ThrowIfFailedAsync(async () =>
        {
            db.Users.Add(second);
            await db.SaveChangesAsync();
            return IdentityResult.Success;
        }));
    }
}
