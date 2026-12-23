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

    public List<SessionClimb> Climbs { get; set; } = [];

    // Every block in the session: general notes and those tied to a climb.
    public List<Block> Blocks { get; set; } = [];

    // Both UTC.
    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }
}
