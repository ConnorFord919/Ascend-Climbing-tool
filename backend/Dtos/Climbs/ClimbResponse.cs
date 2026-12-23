using Ascend.Api.Models;

namespace Ascend.Api.Dtos.Climbs;

public class ClimbResponse
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public Discipline Discipline { get; set; }

    public GradeSystem GradeSystem { get; set; }

    public string GradeRaw { get; set; } = string.Empty;

    public int? LocationId { get; set; }

    public string? LocationName { get; set; }

    public bool IsProject { get; set; }

    public ProjectStatus? ProjectStatus { get; set; }
}
