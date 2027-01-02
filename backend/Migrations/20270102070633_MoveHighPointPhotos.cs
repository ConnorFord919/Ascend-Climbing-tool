using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Ascend.Api.Migrations
{
    /// <inheritdoc />
    public partial class MoveHighPointPhotos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(
                """
                INSERT INTO "HighPointPhotos" ("HighPointId", "MediaId")
                SELECT "Id", "MediaId" FROM "HighPoints" WHERE "MediaId" IS NOT NULL;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // The old column has room for one photo: the oldest.
            migrationBuilder.Sql(
                """
                UPDATE "HighPoints" SET "MediaId" =
                    (SELECT min(p."MediaId") FROM "HighPointPhotos" p WHERE p."HighPointId" = "HighPoints"."Id");
                DELETE FROM "HighPointPhotos";
                """);
        }
    }
}
