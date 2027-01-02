using Ascend.Api.Dtos.BetaMaps;

namespace Ascend.Api.Services;

// The beta map of a climb, with one version kept per session. The methods that take a user
// act only on that user's own climbs. They throw Exceptions.UserNotFoundException if the user
// no longer exists, and Exceptions.NotFoundException if any id isn't one of theirs.
public interface IBetaMapService
{
    /// <summary>
    /// The current map, or the map as it was in the given session. The climb's latest session
    /// always has the current one.
    /// </summary>
    Task<BetaMapResponse> GetBetaMapAsync(int userId, int climbId, int? sessionId);

    /// <summary>
    /// Replaces the nodes and their places, and returns the current map. Edits go to the
    /// version of the climb's latest session, which starts as a copy of the current map.
    /// </summary>
    /// <exception cref="Exceptions.BetaMapConflictException">The map has changed since the given revision.</exception>
    Task<BetaMapResponse> SaveBetaMapAsync(int userId, int climbId, SaveBetaMapRequest request);

    /// <summary>Saves one node's title and notes, in the same version as SaveBetaMapAsync would.</summary>
    /// <exception cref="Exceptions.BetaMapConflictException">They have changed since the given revision.</exception>
    Task<BetaMapResponse> SaveNodeTextAsync(
        int userId, int climbId, Guid nodeId, SaveBetaMapNodeTextRequest request);

    /// <summary>
    /// Call before deleting climbs from a session, or the whole session, and then save. Later
    /// sessions go on showing the same maps, and a current map is never lost.
    /// </summary>
    Task ReleaseVersionsAsync(IReadOnlyCollection<int> sessionClimbIds);
}
