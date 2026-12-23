using System.ComponentModel.DataAnnotations;

namespace Ascend.Api.Dtos.Photos;

// Sent as multipart/form-data.
public class UploadPhotoRequest
{
    // Its size and format are checked by MediaService, which has to read it anyway.
    [Required]
    public IFormFile? File { get; set; }

    // Made up by the client. Sending the same one again is a retry, not a second photo.
    [Required]
    public Guid? UploadId { get; set; }
}
