namespace Ascend.Api.Models;

// A photo of a highpoint. When a later session starts from a copy of the highpoint, both have
// the same stored photo.
public class HighPointPhoto
{
    public int HighPointId { get; set; }

    public int MediaId { get; set; }

    public Media Media { get; set; } = null!;
}
