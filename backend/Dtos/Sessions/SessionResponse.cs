using Ascend.Api.Models;

namespace Ascend.Api.Dtos.Sessions;

public class SessionResponse
{
    public int Id { get; set; }

    public DateOnly Date { get; set; }

    public string? Title { get; set; }

    public int? LocationId { get; set; }

    public string? LocationName { get; set; }

    public int? Rating { get; set; }

    public int? DurationMinutes { get; set; }

    public TimeOnly? StartTime { get; set; }

    public Temperature? Temperature { get; set; }

    public Humidity? Humidity { get; set; }

    public Friction? Friction { get; set; }

    // General notes only; a climb's notes are nested in the climb.
    public IReadOnlyList<BlockResponse> Blocks { get; set; } = [];

    public IReadOnlyList<SessionClimbResponse> Climbs { get; set; } = [];
}
