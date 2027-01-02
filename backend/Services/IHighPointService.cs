using Ascend.Api.Dtos.HighPoints;
using Ascend.Api.Dtos.Photos;

namespace Ascend.Api.Services;

// The highpoint of a project. Each session shows its own, or else the last one set before it.
// The methods that take a user change it in one session, which starts from a copy of what it
// shows. Earlier sessions never change, but later ones without their own show the change too.
// They throw Exceptions.UserNotFoundException if the user no longer exists,
// Exceptions.NotFoundException if any id isn't one of theirs, and
// Exceptions.NotAProjectException.
public interface IHighPointService
{
    /// <summary>
    /// Marks a node of the session's beta map, or none. Moving the mark to another node is a new
    /// highpoint, so it starts without a note and photos.
    /// </summary>
    /// <exception cref="Exceptions.HighPointConflictException">It would clear a note or photo that changed since.</exception>
    Task<HighPointResponse> MarkAsync(int userId, int climbId, int sessionId, MarkHighPointRequest request);

    /// <exception cref="Exceptions.HighPointConflictException">The note has changed since the given revision.</exception>
    Task<HighPointResponse> SaveNoteAsync(int userId, int climbId, int sessionId, SaveHighPointNoteRequest request);

    /// <summary>Adds a photo. Repeating an upload id is a retry and adds nothing.</summary>
    /// <exception cref="Exceptions.HighPointPhotoLimitException">It has no room for another.</exception>
    /// <exception cref="Exceptions.InvalidPhotoException">The file isn't a photo that can be used.</exception>
    /// <exception cref="Exceptions.UploadIdReusedException">The upload was already added somewhere else.</exception>
    Task<HighPointResponse> AddPhotoAsync(int userId, int climbId, int sessionId, UploadPhotoRequest request);

    /// <summary>Takes the photo off the highpoint, if it still has that one. Earlier sessions keep it.</summary>
    Task<HighPointResponse> DeletePhotoAsync(int userId, int climbId, int sessionId, int photoId);

    /// <summary>
    /// Call before deleting climbs from a session, or the whole session, and then save. A later
    /// session that was showing its highpoint takes it over; otherwise it is deleted with it.
    /// </summary>
    Task ReleaseAsync(IReadOnlyCollection<int> sessionClimbIds);
}
