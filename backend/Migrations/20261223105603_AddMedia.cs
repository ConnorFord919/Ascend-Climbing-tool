using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Ascend.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddMedia : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "MediaId",
                table: "Blocks",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddUniqueConstraint(
                name: "AK_Climbs_Id_UserId",
                table: "Climbs",
                columns: new[] { "Id", "UserId" });

            migrationBuilder.CreateTable(
                name: "Media",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    UserId = table.Column<int>(type: "INTEGER", nullable: false),
                    UploadId = table.Column<Guid>(type: "TEXT", nullable: false),
                    ClimbId = table.Column<int>(type: "INTEGER", nullable: true),
                    StorageKey = table.Column<string>(type: "TEXT", nullable: false),
                    ThumbnailKey = table.Column<string>(type: "TEXT", nullable: false),
                    Width = table.Column<int>(type: "INTEGER", nullable: false),
                    Height = table.Column<int>(type: "INTEGER", nullable: false),
                    Bytes = table.Column<long>(type: "INTEGER", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Media", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Media_Climbs_ClimbId_UserId",
                        columns: x => new { x.ClimbId, x.UserId },
                        principalTable: "Climbs",
                        principalColumns: new[] { "Id", "UserId" });
                    table.ForeignKey(
                        name: "FK_Media_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Blocks_MediaId",
                table: "Blocks",
                column: "MediaId",
                unique: true);

            migrationBuilder.AddCheckConstraint(
                name: "CK_Blocks_MediaId",
                table: "Blocks",
                sql: "(\"Type\" = 'Text') = (\"MediaId\" IS NULL)");

            migrationBuilder.CreateIndex(
                name: "IX_Media_ClimbId_UserId",
                table: "Media",
                columns: new[] { "ClimbId", "UserId" });

            migrationBuilder.CreateIndex(
                name: "IX_Media_UserId_UploadId",
                table: "Media",
                columns: new[] { "UserId", "UploadId" },
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_Blocks_Media_MediaId",
                table: "Blocks",
                column: "MediaId",
                principalTable: "Media",
                principalColumn: "Id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Blocks_Media_MediaId",
                table: "Blocks");

            migrationBuilder.DropTable(
                name: "Media");

            migrationBuilder.DropUniqueConstraint(
                name: "AK_Climbs_Id_UserId",
                table: "Climbs");

            migrationBuilder.DropIndex(
                name: "IX_Blocks_MediaId",
                table: "Blocks");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Blocks_MediaId",
                table: "Blocks");

            migrationBuilder.DropColumn(
                name: "MediaId",
                table: "Blocks");
        }
    }
}
