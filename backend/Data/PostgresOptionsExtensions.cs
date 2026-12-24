using Microsoft.EntityFrameworkCore;

namespace Ascend.Api.Data;

public static class PostgresOptionsExtensions
{
    private const int MaxRetries = 5;
    private static readonly TimeSpan MaxRetryDelay = TimeSpan.FromSeconds(10);

    // How the app connects to Postgres. The tests use it too, so both behave the same.
    // Neon drops idle connections when it goes to sleep, so failed connections are retried.
    // With retries on, a manual transaction must run inside CreateExecutionStrategy().
    public static DbContextOptionsBuilder UseAppPostgres(
        this DbContextOptionsBuilder options, string connectionString) =>
        options.UseNpgsql(
            connectionString,
            npgsql => npgsql.EnableRetryOnFailure(MaxRetries, MaxRetryDelay, errorCodesToAdd: null));
}
