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

    // Only if it was set or changed in this session, and only for projects.
    public ClimbTimelineHighPointResponse? HighPoint { get; set; }

    // Whether its beta map had any nodes as of this session. Hidden unless it is a project.
    public bool HasBetaMap { get; set; }

    public IReadOnlyList<BlockResponse> Blocks { get; set; } = [];
}
