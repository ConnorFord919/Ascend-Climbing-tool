using Ascend.Api.Dtos.Photos;
using Ascend.Api.Models;

namespace Ascend.Api.Dtos.Sessions;

public class BlockResponse
{
    public int Id { get; set; }

    // Null means general session notes.
    public int? SessionClimbId { get; set; }

    public BlockType Type { get; set; }

    // For a photo, its caption.
    public string Text { get; set; } = string.Empty;

    // Null for a text block.
    public PhotoResponse? Photo { get; set; }
}
