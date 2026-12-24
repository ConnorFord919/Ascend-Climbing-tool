using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Ascend.Api.Migrations
{
    /// <inheritdoc />
    public partial class InitialPostgres : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterDatabase()
                .Annotation("Npgsql:CollationDefinition:case_insensitive", "und-u-ks-level2,und-u-ks-level2,icu,False");

            migrationBuilder.CreateTable(
                name: "Users",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Username = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    PasswordHash = table.Column<string>(type: "text", nullable: false),
                    Email = table.Column<string>(type: "character varying(254)", maxLength: 254, nullable: true),
                    Profile_HeightCm = table.Column<double>(type: "double precision", nullable: true),
                    Profile_WingspanCm = table.Column<double>(type: "double precision", nullable: true),
                    Profile_HardestSportSend = table.Column<string>(type: "text", nullable: true),
                    Profile_HardestBoulderSend = table.Column<string>(type: "text", nullable: true),
                    Profile_ClimbsTrad = table.Column<bool>(type: "boolean", nullable: false),
                    Profile_ClimbsSport = table.Column<bool>(type: "boolean", nullable: false),
                    Profile_ClimbsBoulder = table.Column<bool>(type: "boolean", nullable: false),
                    Profile_ClimbingSinceYear = table.Column<int>(type: "integer", nullable: true),
                    Preferences_IsProfilePublic = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    Preferences_SportGradeSystem = table.Column<string>(type: "text", nullable: false, defaultValue: "French"),
                    Preferences_BoulderGradeSystem = table.Column<string>(type: "text", nullable: false, defaultValue: "VScale"),
                    Preferences_ProjectsPrivateByDefault = table.Column<bool>(type: "boolean", nullable: false),
                    Preferences_UnitSystem = table.Column<string>(type: "text", nullable: false, defaultValue: "Metric")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Users", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Locations",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    UserId = table.Column<int>(type: "integer", nullable: false),
                    Name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false, collation: "case_insensitive")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Locations", x => x.Id);
                    table.UniqueConstraint("AK_Locations_Id_UserId", x => new { x.Id, x.UserId });
                    table.ForeignKey(
                        name: "FK_Locations_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Climbs",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    UserId = table.Column<int>(type: "integer", nullable: false),
                    Name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Discipline = table.Column<string>(type: "text", nullable: false),
                    GradeSystem = table.Column<string>(type: "text", nullable: false),
                    GradeRaw = table.Column<string>(type: "text", nullable: false),
                    LocationId = table.Column<int>(type: "integer", nullable: true),
                    IsProject = table.Column<bool>(type: "boolean", nullable: false),
                    ProjectStatus = table.Column<string>(type: "text", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Climbs", x => x.Id);
                    table.UniqueConstraint("AK_Climbs_Id_UserId", x => new { x.Id, x.UserId });
                    table.ForeignKey(
                        name: "FK_Climbs_Locations_LocationId_UserId",
                        columns: x => new { x.LocationId, x.UserId },
                        principalTable: "Locations",
                        principalColumns: new[] { "Id", "UserId" });
                    table.ForeignKey(
                        name: "FK_Climbs_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Sessions",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    UserId = table.Column<int>(type: "integer", nullable: false),
                    Date = table.Column<DateOnly>(type: "date", nullable: false),
                    Title = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    LocationId = table.Column<int>(type: "integer", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Sessions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Sessions_Locations_LocationId_UserId",
                        columns: x => new { x.LocationId, x.UserId },
                        principalTable: "Locations",
                        principalColumns: new[] { "Id", "UserId" });
                    table.ForeignKey(
                        name: "FK_Sessions_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Media",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    UserId = table.Column<int>(type: "integer", nullable: false),
                    UploadId = table.Column<Guid>(type: "uuid", nullable: false),
                    ClimbId = table.Column<int>(type: "integer", nullable: true),
                    StorageKey = table.Column<string>(type: "text", nullable: false),
                    ThumbnailKey = table.Column<string>(type: "text", nullable: false),
                    Width = table.Column<int>(type: "integer", nullable: false),
                    Height = table.Column<int>(type: "integer", nullable: false),
                    Bytes = table.Column<long>(type: "bigint", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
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

            migrationBuilder.CreateTable(
                name: "SessionClimbs",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    SessionId = table.Column<int>(type: "integer", nullable: false),
                    ClimbId = table.Column<int>(type: "integer", nullable: false),
                    Position = table.Column<int>(type: "integer", nullable: false),
                    Attempts = table.Column<int>(type: "integer", nullable: false),
                    Sent = table.Column<bool>(type: "boolean", nullable: false),
                    HighPoint = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SessionClimbs", x => x.Id);
                    table.UniqueConstraint("AK_SessionClimbs_Id_SessionId", x => new { x.Id, x.SessionId });
                    table.ForeignKey(
                        name: "FK_SessionClimbs_Climbs_ClimbId",
                        column: x => x.ClimbId,
                        principalTable: "Climbs",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_SessionClimbs_Sessions_SessionId",
                        column: x => x.SessionId,
                        principalTable: "Sessions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Blocks",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    SessionId = table.Column<int>(type: "integer", nullable: false),
                    SessionClimbId = table.Column<int>(type: "integer", nullable: true),
                    Type = table.Column<string>(type: "text", nullable: false),
                    Position = table.Column<int>(type: "integer", nullable: false),
                    Text = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    MediaId = table.Column<int>(type: "integer", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Blocks", x => x.Id);
                    table.CheckConstraint("CK_Blocks_MediaId", "(\"Type\" = 'Text') = (\"MediaId\" IS NULL)");
                    table.ForeignKey(
                        name: "FK_Blocks_Media_MediaId",
                        column: x => x.MediaId,
                        principalTable: "Media",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_Blocks_SessionClimbs_SessionClimbId_SessionId",
                        columns: x => new { x.SessionClimbId, x.SessionId },
                        principalTable: "SessionClimbs",
                        principalColumns: new[] { "Id", "SessionId" },
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Blocks_Sessions_SessionId",
                        column: x => x.SessionId,
                        principalTable: "Sessions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Blocks_MediaId",
                table: "Blocks",
                column: "MediaId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Blocks_SessionClimbId_SessionId",
                table: "Blocks",
                columns: new[] { "SessionClimbId", "SessionId" });

            migrationBuilder.CreateIndex(
                name: "IX_Blocks_SessionId",
                table: "Blocks",
                column: "SessionId");

            migrationBuilder.CreateIndex(
                name: "IX_Climbs_LocationId_UserId",
                table: "Climbs",
                columns: new[] { "LocationId", "UserId" });

            migrationBuilder.CreateIndex(
                name: "IX_Climbs_UserId_IsProject",
                table: "Climbs",
                columns: new[] { "UserId", "IsProject" });

            migrationBuilder.CreateIndex(
                name: "IX_Locations_UserId_Name",
                table: "Locations",
                columns: new[] { "UserId", "Name" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Media_ClimbId_UserId",
                table: "Media",
                columns: new[] { "ClimbId", "UserId" });

            migrationBuilder.CreateIndex(
                name: "IX_Media_UserId_UploadId",
                table: "Media",
                columns: new[] { "UserId", "UploadId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_SessionClimbs_ClimbId",
                table: "SessionClimbs",
                column: "ClimbId");

            migrationBuilder.CreateIndex(
                name: "IX_SessionClimbs_SessionId_ClimbId",
                table: "SessionClimbs",
                columns: new[] { "SessionId", "ClimbId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Sessions_LocationId_UserId",
                table: "Sessions",
                columns: new[] { "LocationId", "UserId" });

            migrationBuilder.CreateIndex(
                name: "IX_Sessions_UserId_Date",
                table: "Sessions",
                columns: new[] { "UserId", "Date" });

            migrationBuilder.CreateIndex(
                name: "IX_Users_Username",
                table: "Users",
                column: "Username",
                unique: true);

            // Added by hand: EF can't express it. Deleting a user cascades to their climbs and
            // sessions, but Postgres would check this key before the sessions' part is done.
            migrationBuilder.Sql("""
                ALTER TABLE "SessionClimbs" ALTER CONSTRAINT "FK_SessionClimbs_Climbs_ClimbId"
                DEFERRABLE INITIALLY DEFERRED;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Blocks");

            migrationBuilder.DropTable(
                name: "Media");

            migrationBuilder.DropTable(
                name: "SessionClimbs");

            migrationBuilder.DropTable(
                name: "Climbs");

            migrationBuilder.DropTable(
                name: "Sessions");

            migrationBuilder.DropTable(
                name: "Locations");

            migrationBuilder.DropTable(
                name: "Users");
        }
    }
}
