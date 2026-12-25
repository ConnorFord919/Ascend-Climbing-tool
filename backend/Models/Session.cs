namespace Ascend.Api.Models;

// One day's climbing: a notebook of text blocks, some of them tied to a climb.
public class Session
{
    public int Id { get; set; }

    public int UserId { get; set; }

    // The user's local date.
    public DateOnly Date { get; set; }

    public string? Title { get; set; }

    public int? LocationId { get; set; }

    // Loaded with every query (AutoInclude in AppDbContext).
    public Location? Location { get; set; }

    // Stars, 1 to 5. Null means unrated.
    public int? Rating { get; set; }

    public int? DurationMinutes { get; set; }

    // The user's local time as entered, with no time zone. Only set along with DurationMinutes.
    // The end is never stored: it is the start plus the duration, and may be the next day.
    public TimeOnly? StartTime { get; set; }

    // Conditions, one column each so a session has at most one of each kind. Null means not set.
    public Temperature? Temperature { get; set; }

    public Humidity? Humidity { get; set; }

    public Friction? Friction { get; set; }

    public List<SessionClimb> Climbs { get; set; } = [];

    // Every block in the session: general notes and those tied to a climb.
    public List<Block> Blocks { get; set; } = [];

    // Both UTC.
    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }
}
