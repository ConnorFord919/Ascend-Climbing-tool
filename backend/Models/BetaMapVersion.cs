namespace Ascend.Api.Models;

// A climb's beta map as it stood in one session. The climb's current map is the version with
// the highest Revision, that is the last one edited, whatever the dates of the sessions.
public class BetaMapVersion
{
    public int Id { get; set; }

    public int ClimbId { get; set; }

    // The climb's entry in the session this version belongs to. Null for the starting version,
    // and for a current map whose session was deleted, until its next edit gives it another.
    public int? SessionClimbId { get; set; }

    public SessionClimb? SessionClimb { get; set; }

    // Made before the climb was in any session. At most one per climb.
    public bool IsStarting { get; set; }

    // Counts the edits to the climb's map, across all its versions.
    public int Revision { get; set; }

    public List<BetaMapNode> Nodes { get; set; } = [];

    // Both UTC.
    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }
}
