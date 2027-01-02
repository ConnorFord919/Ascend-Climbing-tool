using Ascend.Api.Models;
using Ascend.Api.Tests.Fakes;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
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

    // The next two tests go back to an old schema, but add their users, climbs, sessions and
    // media with today's model (in SQL, a user alone takes a dozen columns). So they will fail
    // with "column does not exist" once a later migration adds a column to one of those tables.
    // Delete them then, or as soon as these migrations have run on every real database.

    // Before highpoints were records of their own, each was a text on the climb in its session.
    [Fact]
    public async Task OldHighPointText_BecomesTheNoteOfThatSessionsHighPoint()
    {
        using var db = _testDb.CreateContext();
        var migrator = db.GetService<IMigrator>();
        await migrator.MigrateAsync("AddHighPoints"); // back to before the text was moved
        var user = TestUser.Create("alice");
        db.Users.Add(user);
        await db.SaveChangesAsync();
        var climb = new Climb { UserId = user.Id, Name = "The Slab", GradeRaw = "V3" };
        db.Climbs.Add(climb);
        await db.SaveChangesAsync();
        var entries = new List<SessionClimb>();
        for (var day = 1; day <= 3; day++)
        {
            var session = new Session { UserId = user.Id, Date = new DateOnly(2026, 12, day) };
            db.Sessions.Add(session);
            await db.SaveChangesAsync();
            entries.Add(new SessionClimb { SessionId = session.Id, ClimbId = climb.Id });
        }

        db.SessionClimbs.AddRange(entries);
        await db.SaveChangesAsync();
        var (withText, withEmptyText) = (entries[0].Id, entries[1].Id); // the third has none
        await db.Database.ExecuteSqlAsync(
            $"""UPDATE "SessionClimbs" SET "HighPoint" = 'Last move' WHERE "Id" = {withText}""");
        await db.Database.ExecuteSqlAsync(
            $"""UPDATE "SessionClimbs" SET "HighPoint" = '' WHERE "Id" = {withEmptyText}""");

        await migrator.MigrateAsync();

        var highPoint = await db.HighPoints.Include(h => h.Photos).SingleAsync();
        Assert.Equal((withText, "Last move", 0), (highPoint.SessionClimbId, highPoint.Note, highPoint.TextRevision));
        Assert.Null(highPoint.NodeId);
        Assert.Empty(highPoint.Photos);
    }

    // Before a highpoint could have several photos, its only one was a column of its own.
    [Fact]
    public async Task OldHighPointPhoto_IsKept()
    {
        using var db = _testDb.CreateContext();
        var migrator = db.GetService<IMigrator>();
        await migrator.MigrateAsync("AddNotePhotos"); // back to before the photos were moved
        var user = TestUser.Create("alice");
        db.Users.Add(user);
        await db.SaveChangesAsync();
        var climb = new Climb { UserId = user.Id, Name = "The Slab", GradeRaw = "V3" };
        var session = new Session { UserId = user.Id, Date = new DateOnly(2026, 12, 23) };
        var media = new Media { UserId = user.Id, UploadId = Guid.NewGuid() };
        db.AddRange(climb, session, media);
        await db.SaveChangesAsync();
        var entry = new SessionClimb { SessionId = session.Id, ClimbId = climb.Id };
        db.SessionClimbs.Add(entry);
        await db.SaveChangesAsync();
        await db.Database.ExecuteSqlAsync(
            $"""
            INSERT INTO "HighPoints" ("SessionClimbId", "Note", "TextRevision", "MediaId")
            VALUES ({entry.Id}, '', 0, {media.Id})
            """);

        await migrator.MigrateAsync();

        var highPoint = await db.HighPoints.Include(h => h.Photos).SingleAsync();
        Assert.Equal(entry.Id, highPoint.SessionClimbId);
        Assert.Equal(media.Id, Assert.Single(highPoint.Photos).MediaId);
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
