using Ascend.Api.Dtos.Climbs;
using Ascend.Api.Dtos.Photos;

namespace Ascend.Api.Services;

// Every method acts only on the given user's own climbs, and throws
// Exceptions.UserNotFoundException if that user no longer exists.
public interface IClimbService
{
    /// <summary>The user's climbs, newest first.</summary>
    /// <param name="userId">Whose climbs to return.</param>
    /// <param name="isProject">Only projects (true), only non-projects (false), or everything (null).</param>
    /// <param name="isSent">
    /// Only sent climbs (true), only unsent ones (false), or everything (null). A project counts as
    /// sent while it is completed, so one the user has reopened is unsent; any other climb counts
    /// once it has been sent in a session.
    /// </param>
    Task<IReadOnlyList<ClimbResponse>> GetClimbsAsync(int userId, bool? isProject, bool? isSent);

    /// <summary>Every climb the user has sent, with its first send date, latest first.</summary>
    Task<IReadOnlyList<LogbookEntryResponse>> GetLogbookAsync(int userId);

    /// <summary>The climb with its photos and its notes from every session, oldest session first.</summary>
    /// <exception cref="Exceptions.NotFoundException">The climb isn't one of the user's.</exception>
    Task<ClimbTimelineResponse> GetTimelineAsync(int userId, int climbId);

    Task<ClimbResponse> CreateClimbAsync(int userId, CreateClimbRequest request);

    /// <exception cref="Exceptions.NotFoundException">The climb isn't one of the user's.</exception>
    /// <exception cref="Exceptions.NotAProjectException">The climb isn't a project.</exception>
    Task<ClimbResponse> UpdateProjectStatusAsync(int userId, int climbId, UpdateProjectStatusRequest request);

    /// <summary>Makes an unsent climb an active project. One that is already a project is left as it is.</summary>
    /// <exception cref="Exceptions.NotFoundException">The climb isn't one of the user's.</exception>
    /// <exception cref="Exceptions.ClimbAlreadySentException">The climb has been sent.</exception>
    Task<ClimbResponse> MakeProjectAsync(int userId, int climbId);

    /// <summary>Deletes a climb that is in no session, project or not, with its photos.</summary>
    /// <exception cref="Exceptions.NotFoundException">The climb isn't one of the user's.</exception>
    /// <exception cref="Exceptions.ClimbInSessionException">The climb is in a session.</exception>
    Task DeleteClimbAsync(int userId, int climbId);

    /// <summary>
    /// Deletes a project but never session notes. A climb that is in no session is deleted
    /// with its photos. Otherwise it stays as an ordinary climb and keeps its photos.
    /// </summary>
    /// <exception cref="Exceptions.NotFoundException">The climb isn't one of the user's.</exception>
    /// <exception cref="Exceptions.NotAProjectException">The climb isn't a project.</exception>
    Task DeleteProjectAsync(int userId, int climbId);

    /// <summary>Adds a photo to the climb itself. Repeating an upload returns the photo it added.</summary>
    /// <exception cref="Exceptions.NotFoundException">The climb isn't one of the user's.</exception>
    /// <exception cref="Exceptions.InvalidPhotoException">The file is too big or not a readable photo.</exception>
    /// <exception cref="Exceptions.UploadIdReusedException">The upload was already added somewhere else.</exception>
    /// <exception cref="Exceptions.ClimbPhotoLimitException">The climb already has as many as it can.</exception>
    Task<PhotoResponse> AddPhotoAsync(int userId, int climbId, UploadPhotoRequest request);

    /// <summary>Takes the photo off the climb. Beta maps that use it still show it.</summary>
    /// <exception cref="Exceptions.NotFoundException">The climb isn't one of the user's, or the photo isn't on it.</exception>
    Task DeletePhotoAsync(int userId, int climbId, int photoId);
}
