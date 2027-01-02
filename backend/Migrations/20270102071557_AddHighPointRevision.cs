using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Ascend.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddHighPointRevision : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "Revision",
                table: "HighPoints",
                type: "integer",
                nullable: false,
                defaultValue: 0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Revision",
                table: "HighPoints");
        }
    }
}
