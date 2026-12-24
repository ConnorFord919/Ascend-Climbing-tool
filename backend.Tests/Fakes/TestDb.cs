using Ascend.Api.Data;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Testcontainers.PostgreSql;

namespace Ascend.Api.Tests.Fakes;

// A real Postgres database for one test, so constraints behave exactly as in the app.
// All tests share one server in Docker. The migrations run once, into a template
// database, and each test gets its own copy of that, which takes milliseconds.
public sealed class TestDb : IDisposable
{
    // The same major version as the Neon project.
    private const string PostgresImage = "postgres:18";
    private const string TemplateName = "ascend_template";

    // Never stopped here: Testcontainers removes the container when the test run ends.
    private static readonly Lazy<Task<PostgreSqlContainer>> Server = new(StartServerAsync);

    private readonly string _name = $"test_{Guid.NewGuid():N}";
    private readonly PostgreSqlContainer _server;

    public TestDb()
    {
        // Task.Run, because blocking on xUnit's own threads could deadlock.
        _server = Task.Run(() => Server.Value).GetAwaiter().GetResult();
        RunOnServer(_server, $"CREATE DATABASE {_name} TEMPLATE {TemplateName}");
    }

    public string ConnectionString => ConnectionStringTo(_server, _name);

    // Each call gives a fresh context (like a fresh request) over the same data.
    public AppDbContext CreateContext() => CreateContext(_server, _name);

    // FORCE, in case a failed test left a connection open. IF EXISTS, because TestApp's base
    // class disposes twice.
    public void Dispose() => RunOnServer(_server, $"DROP DATABASE IF EXISTS {_name} WITH (FORCE)");

    private static async Task<PostgreSqlContainer> StartServerAsync()
    {
        // The data is thrown away, so skip the slow writes that protect it from a crash.
        var server = new PostgreSqlBuilder(PostgresImage)
            .WithCommand("-c", "fsync=off", "-c", "synchronous_commit=off", "-c", "full_page_writes=off")
            .Build();
        await server.StartAsync();

        await using var db = CreateContext(server, TemplateName);
        await db.Database.MigrateAsync();
        return server;
    }

    private static AppDbContext CreateContext(PostgreSqlContainer server, string database)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>();
        options.UseAppPostgres(ConnectionStringTo(server, database));
        return new AppDbContext(options.Options);
    }

    // Without pooling, nothing stays connected to the template (which would stop it being
    // copied), and finished tests don't hold on to connections.
    private static string ConnectionStringTo(PostgreSqlContainer server, string database) =>
        new NpgsqlConnectionStringBuilder(server.GetConnectionString())
        {
            Database = database,
            Pooling = false,
        }.ConnectionString;

    private static void RunOnServer(PostgreSqlContainer server, string sql)
    {
        using var connection = new NpgsqlConnection(ConnectionStringTo(server, "postgres"));
        connection.Open();
        using var command = new NpgsqlCommand(sql, connection);
        command.ExecuteNonQuery();
    }
}
