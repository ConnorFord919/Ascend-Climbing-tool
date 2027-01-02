using Ascend.Api.Dtos.Climbs;
using Ascend.Api.Dtos.Photos;

namespace Ascend.Api.Dtos.BetaMaps;

// A climb's beta map: the current one, or as it was in an older session.
public class BetaMapResponse
{
    public ClimbResponse Climb { get; set; } = new();

    // True for the current map, the only one that can be edited.
    public bool IsCurrent { get; set; }

    // Send it back when saving the drawing. 0 when there is no map yet.
    public int Revision { get; set; }

    // The session this was asked for. Null when the current map was asked for.
    public BetaMapSessionResponse? Session { get; set; }

    // Where edits are saved: the climb's latest session. Null means it is in none yet, so
    // they go to the starting version.
    public BetaMapSessionResponse? SavesTo { get; set; }

    // The current map has every photo of the climb; an older one only those it uses.
    public IReadOnlyList<PhotoResponse> Photos { get; set; } = [];

    // Those in Photos that no longer belong to the climb. New nodes can't go on them.
    public IReadOnlyList<int> RemovedPhotoIds { get; set; } = [];

    // In order, across all the photos.
    public IReadOnlyList<BetaMapNodeResponse> Nodes { get; set; } = [];
}
