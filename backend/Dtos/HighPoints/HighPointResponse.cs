using Ascend.Api.Dtos.Photos;

namespace Ascend.Api.Dtos.HighPoints;

public class HighPointResponse
{
    // Null when no node is marked, or when the map no longer has it.
    public Guid? NodeId { get; set; }

    public string Note { get; set; } = string.Empty;

    // Send it back when saving the note.
    public int TextRevision { get; set; }

    public IReadOnlyList<PhotoResponse> Photos { get; set; } = [];
}
