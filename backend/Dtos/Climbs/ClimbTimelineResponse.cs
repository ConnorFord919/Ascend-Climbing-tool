using Ascend.Api.Dtos.Photos;

namespace Ascend.Api.Dtos.Climbs;

public class ClimbTimelineResponse
{
    public ClimbResponse Climb { get; set; } = new();

    // Photos of the climb itself, oldest first. Those in session notes are in Entries.
    public IReadOnlyList<PhotoResponse> Photos { get; set; } = [];

    // Every session the climb was worked in, oldest first.
    public IReadOnlyList<ClimbTimelineEntryResponse> Entries { get; set; } = [];
}
