namespace Ascend.Api.Models;

// One climb in a user's own list. A project is a climb with IsProject set, not a separate entity.
public class Climb
{
    public int Id { get; set; }

    public int UserId { get; set; }

    public string Name { get; set; } = string.Empty;

    public Discipline Discipline { get; set; }

    public GradeSystem GradeSystem { get; set; }

    // Exactly as the user entered it, in GradeSystem. Never overwrite it with a converted grade.
    public string GradeRaw { get; set; } = string.Empty;

    public int? LocationId { get; set; }

    // Loaded with every query (AutoInclude in AppDbContext).
    public Location? Location { get; set; }

    public bool IsProject { get; set; }

    // Null unless IsProject.
    public ProjectStatus? ProjectStatus { get; set; }

    // Both UTC.
    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }
}
