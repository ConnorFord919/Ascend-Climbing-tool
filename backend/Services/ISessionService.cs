using Ascend.Api.Dtos.Photos;
using Ascend.Api.Dtos.Sessions;

namespace Ascend.Api.Services;

// Sessions, the climbs in them and their notes. Every method acts only on the given
// user's own records. It throws Exceptions.UserNotFoundException if that user no longer
// exists, and Exceptions.NotFoundException if any id isn't one of theirs.
public interface ISessionService
{
    /// <summary>The user's sessions, latest date first.</summary>
    Task<IReadOnlyList<SessionSummaryResponse>> GetSessionsAsync(int userId);

    Task<SessionResponse> GetSessionAsync(int userId, int sessionId);

    /// <summary>Creates a session with one empty block, ready to write in.</summary>
    Task<SessionResponse> CreateSessionAsync(int userId, SaveSessionRequest request);

    Task<SessionResponse> UpdateSessionAsync(int userId, int sessionId, SaveSessionRequest request);

    /// <summary>Deletes the session and its notes. The climbs themselves stay, with their current beta maps, but a project whose only send was here is active again.</summary>
    Task DeleteSessionAsync(int userId, int sessionId);

    /// <summary>Adds a climb, creating it first if it's new, with one empty block to write in.</summary>
    /// <exception cref="Exceptions.ClimbAlreadyInSessionException">The climb is already there.</exception>
    Task<SessionClimbResponse> AddClimbAsync(int userId, int sessionId, AddSessionClimbRequest request);

    /// <summary>
    /// Saves how the climb went. Marking a project as sent completes it; taking back its only
    /// send makes it active again.
    /// </summary>
    Task<SessionClimbResponse> UpdateSessionClimbAsync(
        int userId, int sessionClimbId, UpdateSessionClimbRequest request);

    /// <summary>Removes the climb and its notes from the session. The climb itself stays, with its current beta map, but a project whose only send this was is active again.</summary>
    Task DeleteSessionClimbAsync(int userId, int sessionClimbId);

    Task<BlockResponse> CreateBlockAsync(int userId, int sessionId, SaveBlockRequest request);

    /// <summary>
    /// Adds a photo as a block at the end of the climb's notes, or of the general notes.
    /// Repeating an upload returns the block it added.
    /// </summary>
    /// <exception cref="Exceptions.InvalidPhotoException">The file is too big or not a readable photo.</exception>
    /// <exception cref="Exceptions.UploadIdReusedException">The upload was already added somewhere else.</exception>
    Task<BlockResponse> AddPhotoAsync(int userId, int sessionId, UploadSessionPhotoRequest request);

    /// <summary>Changes a block's text. A different SessionClimbId moves it to the end of that climb's notes.</summary>
    Task<BlockResponse> UpdateBlockAsync(int userId, int blockId, SaveBlockRequest request);

    Task DeleteBlockAsync(int userId, int blockId);
}
