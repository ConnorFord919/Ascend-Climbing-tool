using Ascend.Api.Dtos.Photos;

namespace Ascend.Api.Dtos.BetaMaps;

public class BetaMapNodeResponse
{
    public Guid Id { get; set; }

    public int PhotoId { get; set; }

    // Relative to the photo, 0 to 1 from its top left corner.
    public double X { get; set; }

    public double Y { get; set; }

    public string Title { get; set; } = string.Empty;

    public string Notes { get; set; } = string.Empty;

    // Part of its notes.
    public IReadOnlyList<PhotoResponse> Photos { get; set; } = [];

    // Send it back when saving the title and notes.
    public int TextRevision { get; set; }
}
