using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Ascend.Api.Migrations
{
    /// <inheritdoc />
    public partial class DropHighPointMediaId : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_HighPoints_Media_MediaId",
                table: "HighPoints");

            migrationBuilder.DropIndex(
                name: "IX_HighPoints_MediaId",
                table: "HighPoints");

            migrationBuilder.DropColumn(
                name: "MediaId",
                table: "HighPoints");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "MediaId",
                table: "HighPoints",
                type: "integer",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_HighPoints_MediaId",
                table: "HighPoints",
                column: "MediaId");

            migrationBuilder.AddForeignKey(
                name: "FK_HighPoints_Media_MediaId",
                table: "HighPoints",
                column: "MediaId",
                principalTable: "Media",
                principalColumn: "Id");
        }
    }
}
