namespace Ascend.Api.Models;

// A photo in the notes of a beta map node, in one version of the map. Versions share the
// stored photo, so an older one keeps it when it is taken off the current map.
public class BetaMapNodePhoto
{
    public int VersionId { get; set; }

    public Guid NodeId { get; set; }

    public int MediaId { get; set; }

    public Media Media { get; set; } = null!;
}
