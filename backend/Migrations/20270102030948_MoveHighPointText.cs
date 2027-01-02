using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Ascend.Api.Migrations
{
    /// <inheritdoc />
    public partial class MoveHighPointText : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // The old text becomes the note of the same session's highpoint, with no node marked.
            migrationBuilder.Sql(
                """
                INSERT INTO "HighPoints" ("SessionClimbId", "Note", "TextRevision")
                SELECT "Id", "HighPoint", 0 FROM "SessionClimbs" WHERE "HighPoint" <> '';
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Marks and photos have no place in the old column, nor does text over its limit.
            migrationBuilder.Sql(
                """
                UPDATE "SessionClimbs" SET "HighPoint" = left(h."Note", 200)
                FROM "HighPoints" h WHERE h."SessionClimbId" = "SessionClimbs"."Id" AND h."Note" <> '';
                DELETE FROM "HighPoints";
                """);
        }
    }
}
