using Ascend.Api.Exceptions;
using Ascend.Api.Validation;
using SkiaSharp;

namespace Ascend.Api.Services;

// Registered as a singleton, so the limit on simultaneous decodes covers the whole app.
public sealed class PhotoProcessor : IPhotoProcessor, IDisposable
{
    private const int DisplayMaxSide = 2048;
    private const int DisplayQuality = 80;
    private const int ThumbnailMaxSide = 480;
    private const int ThumbnailQuality = 70;

    // A decoded photo takes 4 bytes per pixel, so up to 64 MB each.
    private const int MaxSimultaneous = 2;

    // Smooth when shrinking a lot, where plain linear filtering would skip pixels.
    private static readonly SKSamplingOptions Sampling = new(SKFilterMode.Linear, SKMipmapMode.Linear);

    private readonly SemaphoreSlim _slots = new(MaxSimultaneous);

    public void Dispose() => _slots.Dispose();

    public async Task<ProcessedPhoto> ProcessAsync(byte[] file)
    {
        await _slots.WaitAsync();
        try
        {
            return await Task.Run(() => Process(file));
        }
        finally
        {
            _slots.Release();
        }
    }

    // Only pixels are carried over, so metadata such as the GPS position is left behind.
    private static ProcessedPhoto Process(byte[] file)
    {
        using var data = SKData.CreateCopy(file);
        using var codec = SKCodec.Create(data);
        // The real format, read from the bytes. The file name and content type can lie.
        if (codec is null
            || codec.EncodedFormat is not (SKEncodedImageFormat.Jpeg or SKEncodedImageFormat.Png or SKEncodedImageFormat.Webp))
        {
            throw new InvalidPhotoException("The photo must be a JPEG, PNG or WebP image.");
        }

        // From the header, before decoding: a tiny file can unpack to an enormous image.
        if ((long)codec.Info.Width * codec.Info.Height > ValidationRules.PhotoMaxPixels)
        {
            throw new InvalidPhotoException("The photo has too many pixels.");
        }

        // Asking for sRGB converts wide-gamut photos, whose colour profile is dropped too.
        using var srgb = SKColorSpace.CreateSrgb();
        using var original = new SKBitmap(new SKImageInfo(
            codec.Info.Width, codec.Info.Height, SKColorType.Rgba8888, SKAlphaType.Premul, srgb));
        if (codec.GetPixels(original.Info, original.GetPixels()) != SKCodecResult.Success)
        {
            throw new InvalidPhotoException("The photo is damaged and can't be read.");
        }

        using var originalImage = SKImage.FromBitmap(original);
        using var display = Resize(originalImage, codec.EncodedOrigin, DisplayMaxSide);
        using var thumbnail = Resize(display, SKEncodedOrigin.TopLeft, ThumbnailMaxSide);
        return new ProcessedPhoto(
            Encode(display, DisplayQuality), Encode(thumbnail, ThumbnailQuality), display.Width, display.Height);
    }

    // Turns the image upright and shrinks it to fit. Never enlarges it.
    private static SKImage Resize(SKImage image, SKEncodedOrigin origin, int maxSide)
    {
        // The last four EXIF orientations lie on their side.
        var isSideways = origin >= SKEncodedOrigin.LeftTop;
        var (width, height) = isSideways ? (image.Height, image.Width) : (image.Width, image.Height);
        var scale = Math.Min(1f, (float)maxSide / Math.Max(width, height));
        var info = new SKImageInfo(
            Math.Max(1, (int)MathF.Round(width * scale)),
            Math.Max(1, (int)MathF.Round(height * scale)),
            SKColorType.Rgba8888, SKAlphaType.Premul, image.ColorSpace);

        using var surface = SKSurface.Create(info);
        surface.Canvas.Clear(SKColors.Transparent);
        surface.Canvas.Scale((float)info.Width / width, (float)info.Height / height);
        surface.Canvas.Concat(UprightMatrix(origin, image.Width, image.Height));
        surface.Canvas.DrawImage(image, 0, 0, Sampling);
        return surface.Snapshot();
    }

    // Maps each stored pixel to where it belongs, for the eight EXIF orientations.
    private static SKMatrix UprightMatrix(SKEncodedOrigin origin, float w, float h) => origin switch
    {
        SKEncodedOrigin.TopRight => new SKMatrix(-1, 0, w, 0, 1, 0, 0, 0, 1),
        SKEncodedOrigin.BottomRight => new SKMatrix(-1, 0, w, 0, -1, h, 0, 0, 1),
        SKEncodedOrigin.BottomLeft => new SKMatrix(1, 0, 0, 0, -1, h, 0, 0, 1),
        SKEncodedOrigin.LeftTop => new SKMatrix(0, 1, 0, 1, 0, 0, 0, 0, 1),
        SKEncodedOrigin.RightTop => new SKMatrix(0, -1, h, 1, 0, 0, 0, 0, 1),
        SKEncodedOrigin.RightBottom => new SKMatrix(0, -1, h, -1, 0, w, 0, 0, 1),
        SKEncodedOrigin.LeftBottom => new SKMatrix(0, 1, 0, -1, 0, w, 0, 0, 1),
        _ => SKMatrix.Identity,
    };

    private static byte[] Encode(SKImage image, int quality)
    {
        using var encoded = image.Encode(SKEncodedImageFormat.Webp, quality)
            ?? throw new InvalidOperationException("The photo could not be encoded as WebP.");
        return encoded.ToArray();
    }
}
