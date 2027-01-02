using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Ascend.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddNotePhotos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "BetaMapNodePhotos",
                columns: table => new
                {
                    VersionId = table.Column<int>(type: "integer", nullable: false),
                    NodeId = table.Column<Guid>(type: "uuid", nullable: false),
                    MediaId = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_BetaMapNodePhotos", x => new { x.VersionId, x.NodeId, x.MediaId });
                    table.ForeignKey(
                        name: "FK_BetaMapNodePhotos_BetaMapNodes_VersionId_NodeId",
                        columns: x => new { x.VersionId, x.NodeId },
                        principalTable: "BetaMapNodes",
                        principalColumns: new[] { "VersionId", "NodeId" },
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_BetaMapNodePhotos_Media_MediaId",
                        column: x => x.MediaId,
                        principalTable: "Media",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateTable(
                name: "HighPointPhotos",
                columns: table => new
                {
                    HighPointId = table.Column<int>(type: "integer", nullable: false),
                    MediaId = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_HighPointPhotos", x => new { x.HighPointId, x.MediaId });
                    table.ForeignKey(
                        name: "FK_HighPointPhotos_HighPoints_HighPointId",
                        column: x => x.HighPointId,
                        principalTable: "HighPoints",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_HighPointPhotos_Media_MediaId",
                        column: x => x.MediaId,
                        principalTable: "Media",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateIndex(
                name: "IX_BetaMapNodePhotos_MediaId",
                table: "BetaMapNodePhotos",
                column: "MediaId");

            migrationBuilder.CreateIndex(
                name: "IX_HighPointPhotos_MediaId",
                table: "HighPointPhotos",
                column: "MediaId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "BetaMapNodePhotos");

            migrationBuilder.DropTable(
                name: "HighPointPhotos");
        }
    }
}
