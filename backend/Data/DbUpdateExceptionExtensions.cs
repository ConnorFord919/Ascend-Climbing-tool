using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace Ascend.Api.Data;

public static class DbUpdateExceptionExtensions
{
    // SQLite extended error code for a UNIQUE constraint violation.
    private const int SqliteConstraintUnique = 2067;

    public static bool IsUniqueViolation(this DbUpdateException exception) =>
        exception.InnerException is SqliteException { SqliteExtendedErrorCode: SqliteConstraintUnique };
}
