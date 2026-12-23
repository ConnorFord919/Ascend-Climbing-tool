using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Ascend.Api.Migrations
{
    /// <inheritdoc />
    public partial class MoveLocationNames : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Names differing only in case become one location (the Name column is NOCASE).
            migrationBuilder.Sql("""
                INSERT INTO Locations (UserId, Name)
                SELECT UserId, MIN(LocationName)
                FROM (SELECT UserId, LocationName FROM Climbs UNION ALL SELECT UserId, LocationName FROM Sessions)
                WHERE LocationName IS NOT NULL
                GROUP BY UserId, LocationName COLLATE NOCASE;

                UPDATE Climbs SET LocationId =
                    (SELECT l.Id FROM Locations l WHERE l.UserId = Climbs.UserId AND l.Name = Climbs.LocationName);
                UPDATE Sessions SET LocationId =
                    (SELECT l.Id FROM Locations l WHERE l.UserId = Sessions.UserId AND l.Name = Sessions.LocationName);
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                UPDATE Climbs SET LocationName = (SELECT l.Name FROM Locations l WHERE l.Id = Climbs.LocationId);
                UPDATE Sessions SET LocationName = (SELECT l.Name FROM Locations l WHERE l.Id = Sessions.LocationId);
                UPDATE Climbs SET LocationId = NULL;
                UPDATE Sessions SET LocationId = NULL;
                """);
        }
    }
}
