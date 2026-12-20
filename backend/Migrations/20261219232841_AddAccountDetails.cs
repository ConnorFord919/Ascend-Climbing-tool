using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Ascend.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddAccountDetails : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Email",
                table: "Users",
                type: "TEXT",
                maxLength: 254,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Preferences_BoulderGradeSystem",
                table: "Users",
                type: "TEXT",
                nullable: false,
                defaultValue: "VScale");

            migrationBuilder.AddColumn<bool>(
                name: "Preferences_IsProfilePublic",
                table: "Users",
                type: "INTEGER",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "Preferences_ProjectsPrivateByDefault",
                table: "Users",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "Preferences_SportGradeSystem",
                table: "Users",
                type: "TEXT",
                nullable: false,
                defaultValue: "French");

            migrationBuilder.AddColumn<string>(
                name: "Preferences_UnitSystem",
                table: "Users",
                type: "TEXT",
                nullable: false,
                defaultValue: "Metric");

            migrationBuilder.AddColumn<int>(
                name: "Profile_ClimbingSinceYear",
                table: "Users",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "Profile_ClimbsBoulder",
                table: "Users",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "Profile_ClimbsSport",
                table: "Users",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "Profile_ClimbsTrad",
                table: "Users",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "Profile_HardestBoulderSend",
                table: "Users",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Profile_HardestSportSend",
                table: "Users",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "Profile_HeightCm",
                table: "Users",
                type: "REAL",
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "Profile_WeightKg",
                table: "Users",
                type: "REAL",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Email",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "Preferences_BoulderGradeSystem",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "Preferences_IsProfilePublic",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "Preferences_ProjectsPrivateByDefault",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "Preferences_SportGradeSystem",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "Preferences_UnitSystem",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "Profile_ClimbingSinceYear",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "Profile_ClimbsBoulder",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "Profile_ClimbsSport",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "Profile_ClimbsTrad",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "Profile_HardestBoulderSend",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "Profile_HardestSportSend",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "Profile_HeightCm",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "Profile_WeightKg",
                table: "Users");
        }
    }
}
