using Ascend.Api.Data;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace Ascend.Api.Tests.Fakes;

// A real SQLite database that lives in memory for one test. The connection is
// held open because an in-memory SQLite database disappears when it closes.
// Using the real provider means the unique index behaves exactly as in the app.
public sealed class TestDb : IDisposable
{
    private readonly SqliteConnection _connection;

    public TestDb()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();

        using var db = CreateContext();
        db.Database.EnsureCreated();
    }

    // Each call gives a fresh context (like a fresh request) over the same data.
    public AppDbContext CreateContext() =>
        new(new DbContextOptionsBuilder<AppDbContext>().UseSqlite(_connection).Options);

    public void Dispose() => _connection.Dispose();
}
