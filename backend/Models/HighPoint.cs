namespace Ascend.Api.Models;

// The furthest point reached on a climb from the start in one go, as set in one session. It
// counts in later sessions too, until one of them has its own.
public class HighPoint
{
    public int Id { get; set; }

    // At most one per climb in a session.
    public int SessionClimbId { get; set; }

    public SessionClimb SessionClimb { get; set; } = null!;

    // The beta map node it is at. Null when none is marked. The node may have been deleted from
    // the map since, which counts as none marked; sessions whose map still has it keep the mark.
    public Guid? NodeId { get; set; }

    public string Note { get; set; } = string.Empty;

    public List<HighPointPhoto> Photos { get; set; } = [];

    // Counts the edits to the note, to tell when it was changed elsewhere.
    public int TextRevision { get; set; }

    // Counts every change, so that two made at once can't both be saved on top of the same one.
    public int Revision { get; set; }
}
