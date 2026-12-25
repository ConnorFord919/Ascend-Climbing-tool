namespace Ascend.Api.Dtos.Sessions;

public class SessionSummaryResponse
{
    public int Id { get; set; }

    public DateOnly Date { get; set; }

    public string? Title { get; set; }

    public string? LocationName { get; set; }

    public int? DurationMinutes { get; set; }

    public int ClimbCount { get; set; }

    public int SentCount { get; set; }
}
