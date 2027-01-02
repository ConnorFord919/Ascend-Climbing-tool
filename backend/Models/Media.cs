namespace Ascend.Api.Models;

// A stored photo. Its files live in IMediaStorage; this row says whose they are and where.
// It is in use while a Block, a BetaMapNode or a HighPoint points at it, or ClimbId is set. MediaService deletes the
// files and row of anything left unused, so to delete a photo just detach it.
public class Media
{
    public int Id { get; set; }

    public int UserId { get; set; }

    // Chosen by the client, once per photo, so a retried upload isn't stored twice.
    public Guid UploadId { get; set; }

    // Set when the photo belongs to a climb itself rather than to a session's notes.
    public int? ClimbId { get; set; }

    public string StorageKey { get; set; } = string.Empty;

    public string ThumbnailKey { get; set; } = string.Empty;

    // Of the stored photo, in pixels.
    public int Width { get; set; }

    public int Height { get; set; }

    // Both files together.
    public long Bytes { get; set; }

    public DateTime CreatedAt { get; set; } // UTC
}
