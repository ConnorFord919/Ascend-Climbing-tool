using Ascend.Api.Dtos.Photos;

namespace Ascend.Api.Dtos.Climbs;

public class ClimbTimelineResponse
{
    public ClimbResponse Climb { get; set; } = new();

    // Sent on the first attempt ever logged on it.
    public bool Flashed { get; set; }

    // Photos of the climb itself, oldest first. Those in session notes are in Entries.
    public IReadOnlyList<PhotoResponse> Photos { get; set; } = [];

    // Those in Photos that the beta map uses, in any version.
    public IReadOnlyList<int> BetaMapPhotoIds { get; set; } = [];

    // Whether its current beta map has any nodes. It is hidden unless the climb is a project.
    public bool HasBetaMap { get; set; }

    // Every session the climb was worked in, oldest first.
    public IReadOnlyList<ClimbTimelineEntryResponse> Entries { get; set; } = [];
}
