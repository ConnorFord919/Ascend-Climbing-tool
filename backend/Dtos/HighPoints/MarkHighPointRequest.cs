using System.ComponentModel.DataAnnotations;

namespace Ascend.Api.Dtos.HighPoints;

public class MarkHighPointRequest
{
    // Null removes the mark, and keeps the note and photos.
    public Guid? NodeId { get; set; }

    // The highpoint this was based on. Moving the mark clears its note and photos, so that is
    // refused if they, or the mark, have changed since.
    public Guid? CurrentNodeId { get; set; }

    // Empty if it had none.
    [Required]
    public List<int>? CurrentPhotoIds { get; set; }

    // 0 if there was no highpoint.
    [Required]
    public int? TextRevision { get; set; }
}
