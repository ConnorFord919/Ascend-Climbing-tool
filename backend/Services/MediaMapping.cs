using Ascend.Api.Dtos.Photos;
using Ascend.Api.Models;

namespace Ascend.Api.Services;

// Shared by SessionService and ClimbService, which both return photos.
internal static class MediaMapping
{
    public static PhotoResponse ToResponse(this Media media, IMediaStorage storage) => new()
    {
        Id = media.Id,
        Url = storage.GetUrl(media.StorageKey),
        ThumbnailUrl = storage.GetUrl(media.ThumbnailKey),
        Width = media.Width,
        Height = media.Height,
    };
}
