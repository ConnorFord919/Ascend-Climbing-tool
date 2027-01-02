using Ascend.Api.Dtos.Climbs;
using Ascend.Api.Dtos.HighPoints;
using Ascend.Api.Dtos.Photos;

namespace Ascend.Api.Dtos.BetaMaps;

// A climb's beta map: the current one, or the one of a given session.
public class BetaMapResponse
{
    public ClimbResponse Climb { get; set; } = new();

    // Send it back when saving the drawing. 0 when there is no map yet.
    public int Revision { get; set; }

    // The highest revision of any of the climb's versions. The next save, in whichever session,
    // gets the one after it.
    public int LastRevision { get; set; }

    // The session this was asked for. Null when the current map was asked for.
    public BetaMapSessionResponse? Session { get; set; }

    // Where edits are saved: the session this was asked for, or else the climb's latest one.
    // Null means it is in none yet, so they go to the starting version.
    public BetaMapSessionResponse? SavesTo { get; set; }

    // Every photo of the climb, and any others the map uses.
    public IReadOnlyList<PhotoResponse> Photos { get; set; } = [];

    // Those in Photos that no longer belong to the climb. New nodes can't go on them.
    public IReadOnlyList<int> RemovedPhotoIds { get; set; } = [];

    // In order, across all the photos.
    public IReadOnlyList<BetaMapNodeResponse> Nodes { get; set; } = [];

    // As of the same session as the map. Null when none has been set.
    public HighPointResponse? HighPoint { get; set; }
}
