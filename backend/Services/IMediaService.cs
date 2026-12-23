using Ascend.Api.Dtos.Photos;
using Ascend.Api.Models;

namespace Ascend.Api.Services;

// Stores photos, whatever they are for. Callers check who may add one where, then attach
// the result; an upload that is never attached is cleaned up later.
public interface IMediaService
{
    /// <summary>The user's stored photo from this upload, or null if it hasn't got that far.</summary>
    Task<Media?> FindUploadAsync(int userId, Guid uploadId);

    /// <summary>
    /// Processes and stores the photo. Repeating an upload stores its files again under the
    /// same row, since the earlier try may have stopped before saving them.
    /// </summary>
    /// <exception cref="Exceptions.InvalidPhotoException">Too big, or not a readable photo.</exception>
    Task<Media> SavePhotoAsync(int userId, UploadPhotoRequest request);

    /// <summary>
    /// Deletes every photo that nothing uses, apart from recent ones, which may still be
    /// uploading. One that fails is logged and left for the next run.
    /// </summary>
    Task DeleteUnusedAsync(CancellationToken cancellationToken);
}
