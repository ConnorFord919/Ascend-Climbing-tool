using System.Text;
using Ascend.Api.Exceptions;
using Ascend.Api.Services;
using SkiaSharp;

namespace Ascend.Api.Tests.Services;

public sealed class PhotoProcessorTests : IDisposable
{
    private readonly PhotoProcessor _processor = new();

    public void Dispose() => _processor.Dispose();

    // Four quarters: red, green over blue, white.
    private static byte[] CreatePhoto(
        int width, int height, SKEncodedImageFormat format = SKEncodedImageFormat.Jpeg)
    {
        using var surface = SKSurface.Create(new SKImageInfo(width, height));
        void Fill(SKColor color, int column, int row)
        {
            using var paint = new SKPaint { Color = color };
            surface.Canvas.DrawRect(column * width / 2f, row * height / 2f, width / 2f, height / 2f, paint);
        }

        Fill(new SKColor(255, 0, 0), 0, 0);
        Fill(new SKColor(0, 255, 0), 1, 0);
        Fill(new SKColor(0, 0, 255), 0, 1);
        Fill(new SKColor(255, 255, 255), 1, 1);
        using var image = surface.Snapshot();
        using var data = image.Encode(format, 95);
        return data.ToArray();
    }

    // Inserts an EXIF block with an orientation and a camera name after the JPEG's first marker.
    private static byte[] WithExif(byte[] jpeg, byte orientation)
    {
        byte[] tiff =
        [
            .. "MM\0*"u8, 0, 0, 0, 8, // big-endian TIFF header
            0, 2, // two entries
            0x01, 0x0F, 0, 2, 0, 0, 0, 10, 0, 0, 0, 38, // Make: text at offset 38
            0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0,
            0, 0, 0, 0, // no more directories
            .. "SecretCam\0"u8,
        ];
        byte[] body = [.. "Exif\0\0"u8, .. tiff];
        var length = body.Length + 2;
        return [.. jpeg[..2], 0xFF, 0xE1, (byte)(length >> 8), (byte)length, .. body, .. jpeg[2..]];
    }

    private static string ColorAt(SKBitmap bitmap, double x, double y)
    {
        var color = bitmap.GetPixel((int)(bitmap.Width * x), (int)(bitmap.Height * y));
        return (color.Red > 128, color.Green > 128, color.Blue > 128) switch
        {
            (true, false, false) => "red",
            (false, true, false) => "green",
            (false, false, true) => "blue",
            (true, true, true) => "white",
            _ => color.ToString(),
        };
    }

    [Theory]
    [InlineData(SKEncodedImageFormat.Jpeg)]
    [InlineData(SKEncodedImageFormat.Png)]
    [InlineData(SKEncodedImageFormat.Webp)]
    public async Task LargePhoto_IsShrunkToTwoWebPs(SKEncodedImageFormat format)
    {
        var photo = await _processor.ProcessAsync(CreatePhoto(3000, 1500, format));

        Assert.Equal((2048, 1024), (photo.Width, photo.Height));
        using var display = SKCodec.Create(SKData.CreateCopy(photo.Display));
        using var thumbnail = SKCodec.Create(SKData.CreateCopy(photo.Thumbnail));
        Assert.Equal((SKEncodedImageFormat.Webp, 2048), (display.EncodedFormat, display.Info.Width));
        Assert.Equal((SKEncodedImageFormat.Webp, 480), (thumbnail.EncodedFormat, thumbnail.Info.Width));
    }

    [Fact]
    public async Task SmallPhoto_IsNotEnlarged()
    {
        var photo = await _processor.ProcessAsync(CreatePhoto(100, 50));

        Assert.Equal((100, 50), (photo.Width, photo.Height));
    }

    // Where each quarter should end up for every EXIF orientation: top left, top right,
    // bottom left, bottom right.
    [Theory]
    [InlineData(1, "red green blue white")]
    [InlineData(2, "green red white blue")]
    [InlineData(3, "white blue green red")]
    [InlineData(4, "blue white red green")]
    [InlineData(5, "red blue green white")]
    [InlineData(6, "blue red white green")]
    [InlineData(7, "white green blue red")]
    [InlineData(8, "green white red blue")]
    public async Task ExifOrientation_IsAppliedAndMetadataRemoved(byte orientation, string expected)
    {
        var original = WithExif(CreatePhoto(200, 100), orientation);
        Assert.Contains("SecretCam", Encoding.Latin1.GetString(original));

        var photo = await _processor.ProcessAsync(original);

        Assert.Equal(orientation >= 5 ? (100, 200) : (200, 100), (photo.Width, photo.Height));
        using var bitmap = SKBitmap.Decode(photo.Display);
        var quarters = new[] { ColorAt(bitmap, .25, .25), ColorAt(bitmap, .75, .25), ColorAt(bitmap, .25, .75), ColorAt(bitmap, .75, .75) };
        Assert.Equal(expected, string.Join(' ', quarters));
        foreach (var file in new[] { photo.Display, photo.Thumbnail })
        {
            var text = Encoding.Latin1.GetString(file);
            Assert.DoesNotContain("SecretCam", text);
            Assert.DoesNotContain("EXIF", text);
        }
    }

    [Fact]
    public async Task WideGamutPhoto_IsConvertedToSrgb()
    {
        using var displayP3 = SKColorSpace.CreateRgb(SKColorSpaceTransferFn.Srgb, SKColorSpaceXyz.DisplayP3);
        using var surface = SKSurface.Create(new SKImageInfo(64, 64, SKColorType.Rgba8888, SKAlphaType.Premul, displayP3));
        // Stored as (200, 100, 100) in Display P3, which is a stronger red in sRGB.
        using var paint = new SKPaint();
        paint.SetColor(new SKColorF(200 / 255f, 100 / 255f, 100 / 255f), displayP3);
        surface.Canvas.DrawPaint(paint);
        using var data = surface.Snapshot().Encode(SKEncodedImageFormat.Png, 100);

        var photo = await _processor.ProcessAsync(data.ToArray());

        using var bitmap = SKBitmap.Decode(photo.Display);
        var color = bitmap.GetPixel(32, 32);
        Assert.InRange(color.Red, 208, 220);
        Assert.InRange(color.Green, 88, 100);
    }

    [Fact]
    public async Task UnusableFiles_AreRefused()
    {
        var truncated = CreatePhoto(400, 400)[..600];
        foreach (var file in new[] { [], "not a photo"u8.ToArray(), truncated, CreatePhoto(4001, 4000) })
        {
            await Assert.ThrowsAsync<InvalidPhotoException>(() => _processor.ProcessAsync(file));
        }
    }
}
