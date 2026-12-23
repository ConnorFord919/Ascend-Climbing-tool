namespace Ascend.Api.Dtos.Photos;

public class UploadSessionPhotoRequest : UploadPhotoRequest
{
    // The climb in this session to tie the photo to. Null means general notes.
    public int? SessionClimbId { get; set; }
}
