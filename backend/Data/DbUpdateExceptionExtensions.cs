using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Ascend.Api.Data;

public static class DbUpdateExceptionExtensions
{
    public static bool IsUniqueViolation(this DbUpdateException exception) =>
        exception.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation };

    public static bool IsUniqueViolation(this DbUpdateException exception, string indexName) =>
        exception.IsUniqueViolation() && ((PostgresException)exception.InnerException!).ConstraintName == indexName;
}
