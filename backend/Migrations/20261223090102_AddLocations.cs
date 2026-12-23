using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Ascend.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddLocations : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "LocationId",
                table: "Sessions",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "LocationId",
                table: "Climbs",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "Locations",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    UserId = table.Column<int>(type: "INTEGER", nullable: false),
                    Name = table.Column<string>(type: "TEXT", maxLength: 100, nullable: false, collation: "NOCASE")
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

            migrationBuilder.CreateIndex(
                name: "IX_Sessions_LocationId_UserId",
                table: "Sessions",
                columns: new[] { "LocationId", "UserId" });

            migrationBuilder.CreateIndex(
                name: "IX_Climbs_LocationId_UserId",
                table: "Climbs",
                columns: new[] { "LocationId", "UserId" });

            migrationBuilder.CreateIndex(
                name: "IX_Locations_UserId_Name",
                table: "Locations",
                columns: new[] { "UserId", "Name" },
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_Climbs_Locations_LocationId_UserId",
                table: "Climbs",
                columns: new[] { "LocationId", "UserId" },
                principalTable: "Locations",
                principalColumns: new[] { "Id", "UserId" });

            migrationBuilder.AddForeignKey(
                name: "FK_Sessions_Locations_LocationId_UserId",
                table: "Sessions",
                columns: new[] { "LocationId", "UserId" },
                principalTable: "Locations",
                principalColumns: new[] { "Id", "UserId" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Climbs_Locations_LocationId_UserId",
                table: "Climbs");

            migrationBuilder.DropForeignKey(
                name: "FK_Sessions_Locations_LocationId_UserId",
                table: "Sessions");

            migrationBuilder.DropTable(
                name: "Locations");

            migrationBuilder.DropIndex(
                name: "IX_Sessions_LocationId_UserId",
                table: "Sessions");

            migrationBuilder.DropIndex(
                name: "IX_Climbs_LocationId_UserId",
                table: "Climbs");

            migrationBuilder.DropColumn(
                name: "LocationId",
                table: "Sessions");

            migrationBuilder.DropColumn(
                name: "LocationId",
                table: "Climbs");
        }
    }
}
