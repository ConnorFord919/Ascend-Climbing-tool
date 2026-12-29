using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Ascend.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddBetaMaps : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "BetaMapVersions",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    ClimbId = table.Column<int>(type: "integer", nullable: false),
                    SessionClimbId = table.Column<int>(type: "integer", nullable: true),
                    IsStarting = table.Column<bool>(type: "boolean", nullable: false),
                    Revision = table.Column<int>(type: "integer", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_BetaMapVersions", x => x.Id);
                    table.CheckConstraint("CK_BetaMapVersions_IsStarting", "NOT \"IsStarting\" OR \"SessionClimbId\" IS NULL");
                    table.ForeignKey(
                        name: "FK_BetaMapVersions_Climbs_ClimbId",
                        column: x => x.ClimbId,
                        principalTable: "Climbs",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_BetaMapVersions_SessionClimbs_SessionClimbId",
                        column: x => x.SessionClimbId,
                        principalTable: "SessionClimbs",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "BetaMapNodes",
                columns: table => new
                {
                    VersionId = table.Column<int>(type: "integer", nullable: false),
                    NodeId = table.Column<Guid>(type: "uuid", nullable: false),
                    MediaId = table.Column<int>(type: "integer", nullable: false),
                    Position = table.Column<int>(type: "integer", nullable: false),
                    X = table.Column<double>(type: "double precision", nullable: false),
                    Y = table.Column<double>(type: "double precision", nullable: false),
                    Title = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Notes = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                    TextRevision = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_BetaMapNodes", x => new { x.VersionId, x.NodeId });
                    table.CheckConstraint("CK_BetaMapNodes_Place", "\"X\" BETWEEN 0 AND 1 AND \"Y\" BETWEEN 0 AND 1");
                    table.ForeignKey(
                        name: "FK_BetaMapNodes_BetaMapVersions_VersionId",
                        column: x => x.VersionId,
                        principalTable: "BetaMapVersions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_BetaMapNodes_Media_MediaId",
                        column: x => x.MediaId,
                        principalTable: "Media",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateIndex(
                name: "IX_BetaMapNodes_MediaId",
                table: "BetaMapNodes",
                column: "MediaId");

            migrationBuilder.CreateIndex(
                name: "IX_BetaMapVersions_ClimbId_Revision",
                table: "BetaMapVersions",
                columns: new[] { "ClimbId", "Revision" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_BetaMapVersions_SessionClimbId",
                table: "BetaMapVersions",
                column: "SessionClimbId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_BetaMapVersions_Starting",
                table: "BetaMapVersions",
                column: "ClimbId",
                unique: true,
                filter: "\"IsStarting\"");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "BetaMapNodes");

            migrationBuilder.DropTable(
                name: "BetaMapVersions");
        }
    }
}
