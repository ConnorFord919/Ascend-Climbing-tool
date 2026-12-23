namespace Ascend.Api.Dtos.Photos;

public class PhotoResponse
{
    public int Id { get; set; }

    // Both links are signed and expire. They may be paths relative to the API's address.
    public string Url { get; set; } = string.Empty;

    public string ThumbnailUrl { get; set; } = string.Empty;

    public int Width { get; set; }

    public int Height { get; set; }
}
