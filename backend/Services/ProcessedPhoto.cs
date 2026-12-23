namespace Ascend.Api.Services;

// Both images are WebP without metadata. Width and Height are the display image's.
public record ProcessedPhoto(byte[] Display, byte[] Thumbnail, int Width, int Height);
