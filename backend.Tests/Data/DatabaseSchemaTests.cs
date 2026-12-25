using Ascend.Api.Models;
using Ascend.Api.Tests.Fakes;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Ascend.Api.Tests.Data;

// Rules that the migrated database itself enforces, whatever the services do.
public sealed class DatabaseSchemaTests : IDisposable
{
    private readonly TestDb _testDb = new();

    public void Dispose() => _testDb.Dispose();

    [Fact]
    public void Migrations_MatchTheModel()
    {
        using var db = _testDb.CreateContext();

        Assert.False(db.Database.HasPendingModelChanges());
    }

    [Theory]
    [InlineData(BlockType.Text, true)]
    [InlineData(BlockType.Photo, false)]
    public async Task Block_TypeDoesNotFitItsMedia_IsRefused(BlockType type, bool hasMedia)
    {
        using var db = _testDb.CreateContext();
        var user = TestUser.Create("alice");
        db.Users.Add(user);
        await db.SaveChangesAsync();
        var session = new Session { UserId = user.Id, Date = new DateOnly(2026, 12, 23) };
        var media = new Media { UserId = user.Id, UploadId = Guid.NewGuid() };
        db.AddRange(session, media);
        await db.SaveChangesAsync();

        db.Blocks.Add(new Block { SessionId = session.Id, Type = type, MediaId = hasMedia ? media.Id : null });

        var exception = await Assert.ThrowsAsync<DbUpdateException>(() => db.SaveChangesAsync());
        var postgresException = Assert.IsType<PostgresException>(exception.InnerException);
        Assert.Equal("CK_Blocks_MediaId", postgresException.ConstraintName);
    }

    [Theory]
    [InlineData(0, null, false, "CK_Sessions_Rating")]
    [InlineData(null, 1441, false, "CK_Sessions_DurationMinutes")]
    [InlineData(null, null, true, "CK_Sessions_StartTime")]
    public async Task Session_InvalidRatingOrTimes_AreRefused(
        int? rating, int? durationMinutes, bool hasStart, string constraint)
    {
        using var db = _testDb.CreateContext();
        var user = TestUser.Create("alice");
        db.Users.Add(user);
        await db.SaveChangesAsync();

        db.Add(new Session
        {
            UserId = user.Id,
            Date = new DateOnly(2026, 12, 23),
            Rating = rating,
            DurationMinutes = durationMinutes,
            StartTime = hasStart ? new TimeOnly(12, 0) : null,
        });

        var exception = await Assert.ThrowsAsync<DbUpdateException>(() => db.SaveChangesAsync());
        var postgresException = Assert.IsType<PostgresException>(exception.InnerException);
        Assert.Equal(constraint, postgresException.ConstraintName);
    }
}
