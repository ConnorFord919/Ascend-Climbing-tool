using Ascend.Api.Dtos.BetaMaps;
using Ascend.Api.Dtos.Photos;
using Ascend.Api.Models;

namespace Ascend.Api.Services;

// The beta map of a climb, with one version kept per session. The methods that take a user
// act only on that user's own climbs. They throw Exceptions.UserNotFoundException if the user
// no longer exists, Exceptions.NotFoundException if any id isn't one of theirs, and
// Exceptions.NotAProjectException: only projects have a beta map. Each works on the map of the
// given session, or without one on the current map: that of the climb's latest session, or the
// starting version if it is in none.
public interface IBetaMapService
{
    /// <summary>
    /// A session's own version of the map, or else the most recent one before it.
    /// </summary>
    Task<BetaMapResponse> GetBetaMapAsync(int userId, int climbId, int? sessionId);

    /// <summary>
    /// Replaces the nodes and their places, and returns the map. Edits go to the session's own
    /// version, which starts as a copy of the one it shows. Earlier sessions never change, but
    /// later ones without a version of their own show the edit too.
    /// </summary>
    /// <exception cref="Exceptions.BetaMapConflictException">The map has changed since the given revision.</exception>
    Task<BetaMapResponse> SaveBetaMapAsync(int userId, int climbId, int? sessionId, SaveBetaMapRequest request);

    /// <summary>Saves one node's title and notes, in the same version as SaveBetaMapAsync would.</summary>
    /// <exception cref="Exceptions.BetaMapConflictException">They have changed since the given revision.</exception>
    Task<BetaMapResponse> SaveNodeTextAsync(
        int userId, int climbId, int? sessionId, Guid nodeId, SaveBetaMapNodeTextRequest request);

    /// <summary>
    /// Adds a photo to one node's notes, in the same version as SaveBetaMapAsync would. Repeating
    /// an upload id is a retry and adds nothing.
    /// </summary>
    /// <exception cref="Exceptions.BetaMapNodePhotoLimitException">It has no room for another.</exception>
    /// <exception cref="Exceptions.BetaMapConflictException">The map was changed at the same time.</exception>
    /// <exception cref="Exceptions.InvalidPhotoException">The file isn't a photo that can be used.</exception>
    /// <exception cref="Exceptions.UploadIdReusedException">The upload was already added somewhere else.</exception>
    Task<BetaMapResponse> AddNodePhotoAsync(
        int userId, int climbId, int? sessionId, Guid nodeId, UploadPhotoRequest request);

    /// <summary>Takes a photo off one node, if it still has it. Other versions keep it.</summary>
    /// <exception cref="Exceptions.BetaMapConflictException">The map was changed at the same time.</exception>
    Task<BetaMapResponse> DeleteNodePhotoAsync(int userId, int climbId, int? sessionId, Guid nodeId, int photoId);

    /// <summary>
    /// Whether a climb has a map, and had one in each session. The caller must have checked that
    /// it is the user's.
    /// </summary>
    Task<BetaMapPresence> FindMapsAsync(int climbId);

    /// <summary>
    /// The nodes of a climb's map as it was in a session it is in, in order. The caller must
    /// have checked that both are the user's.
    /// </summary>
    Task<IReadOnlyList<BetaMapNode>> GetNodesShownInAsync(int climbId, Session session);

    /// <summary>
    /// Call before deleting climbs from a session, or the whole session, and then save. Later
    /// sessions go on showing the same maps, and a current map is never lost.
    /// </summary>
    Task ReleaseVersionsAsync(IReadOnlyCollection<int> sessionClimbIds);
}
