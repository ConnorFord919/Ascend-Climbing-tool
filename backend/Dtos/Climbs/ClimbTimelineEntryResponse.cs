using Ascend.Api.Dtos.Sessions;

namespace Ascend.Api.Dtos.Climbs;

// How a climb went in one session, with the notes tied to it.
public class ClimbTimelineEntryResponse
{
    public int SessionId { get; set; }

    public DateOnly Date { get; set; }

    public string? SessionTitle { get; set; }

    public string? SessionLocationName { get; set; }

    public int Attempts { get; set; }

    public bool Sent { get; set; }

    public string? HighPoint { get; set; }

    public IReadOnlyList<BlockResponse> Blocks { get; set; } = [];
}
