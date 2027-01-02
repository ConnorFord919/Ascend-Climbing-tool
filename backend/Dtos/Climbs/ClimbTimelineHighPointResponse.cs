using Ascend.Api.Dtos.Photos;

namespace Ascend.Api.Dtos.Climbs;

// The highpoint set in one session, with its node as the beta map was then.
public class ClimbTimelineHighPointResponse
{
    // Counted from 1. Null, like NodeTitle, when no node is marked.
    public int? NodeNumber { get; set; }

    public string? NodeTitle { get; set; }

    public string Note { get; set; } = string.Empty;

    public IReadOnlyList<PhotoResponse> Photos { get; set; } = [];
}
