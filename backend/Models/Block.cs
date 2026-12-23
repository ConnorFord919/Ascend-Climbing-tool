namespace Ascend.Api.Models;

// One piece of a session's notes.
public class Block
{
    public int Id { get; set; }

    public int SessionId { get; set; }

    // The climb these notes belong to. Null means general session notes.
    public int? SessionClimbId { get; set; }

    public BlockType Type { get; set; }

    // Order within its climb, or within the general notes.
    public int Position { get; set; }

    // For a photo, its caption.
    public string Text { get; set; } = string.Empty;

    // Set for a photo, null for text.
    public int? MediaId { get; set; }

    // Loaded with every query (AutoInclude in AppDbContext).
    public Media? Media { get; set; }

    public DateTime CreatedAt { get; set; } // UTC
}
