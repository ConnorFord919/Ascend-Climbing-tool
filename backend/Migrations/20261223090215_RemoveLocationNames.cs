using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Ascend.Api.Migrations
{
    /// <inheritdoc />
    public partial class RemoveLocationNames : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "LocationName",
                table: "Sessions");

            migrationBuilder.DropColumn(
                name: "LocationName",
                table: "Climbs");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "LocationName",
                table: "Sessions",
                type: "TEXT",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "LocationName",
                table: "Climbs",
                type: "TEXT",
                maxLength: 100,
                nullable: true);
        }
    }
}
