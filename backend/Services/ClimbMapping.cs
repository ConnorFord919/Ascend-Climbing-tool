using Ascend.Api.Dtos.Climbs;
using Ascend.Api.Models;

namespace Ascend.Api.Services;

// Shared by ClimbService and SessionService, which can both create a climb.
internal static class ClimbMapping
{
    // The location is the one request.LocationId names, already checked to be the user's.
    public static Climb ToClimb(this CreateClimbRequest request, int userId, Location? location)
    {
        // [Required] on the request guarantees every value is present.
        var isProject = request.IsProject!.Value;
        var now = DateTime.UtcNow;
        return new Climb
        {
            UserId = userId,
            Name = request.Name,
            Discipline = request.Discipline!.Value,
            GradeSystem = request.GradeSystem!.Value,
            GradeRaw = request.GradeRaw,
            Location = location,
            IsProject = isProject,
            ProjectStatus = isProject ? ProjectStatus.Active : null,
            CreatedAt = now,
            UpdatedAt = now,
        };
    }

    public static ClimbResponse ToResponse(this Climb climb) => new()
    {
        Id = climb.Id,
        Name = climb.Name,
        Discipline = climb.Discipline,
        GradeSystem = climb.GradeSystem,
        GradeRaw = climb.GradeRaw,
        LocationId = climb.LocationId,
        LocationName = climb.Location?.Name,
        IsProject = climb.IsProject,
        ProjectStatus = climb.ProjectStatus,
    };
}
