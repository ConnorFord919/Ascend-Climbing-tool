namespace Ascend.Api.Models;

// One critical point of a beta map version. Its key is the version and NodeId together.
public class BetaMapNode
{
    public int VersionId { get; set; }

    // Made by the client. The same node keeps it in every version.
    public Guid NodeId { get; set; }

    // The photo it is on. A photo removed from the climb is kept while any version needs it.
    public int MediaId { get; set; }

    public Media Media { get; set; } = null!;

    // Order within the map, across all its photos.
    public int Position { get; set; }

    // Relative to the photo, 0 to 1 from its top left corner.
    public double X { get; set; }

    public double Y { get; set; }

    public string Title { get; set; } = string.Empty;

    public string Notes { get; set; } = string.Empty;

    // Part of its notes, unlike the photo it is on.
    public List<BetaMapNodePhoto> Photos { get; set; } = [];

    // Counts the edits to the title and notes, to tell when they were changed elsewhere.
    public int TextRevision { get; set; }
}
