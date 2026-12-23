namespace Ascend.Api.Services;

public interface IPhotoProcessor
{
    /// <summary>Turns an uploaded JPEG, PNG or WebP into the two images that are stored.</summary>
    /// <exception cref="Exceptions.InvalidPhotoException">Not a readable photo, or too many pixels.</exception>
    Task<ProcessedPhoto> ProcessAsync(byte[] file);
}
