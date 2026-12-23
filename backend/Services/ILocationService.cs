using Ascend.Api.Dtos.Locations;

namespace Ascend.Api.Services;

// The user's own list of locations. Every method throws Exceptions.UserNotFoundException
// if that user no longer exists.
public interface ILocationService
{
    /// <summary>The user's locations, by name.</summary>
    Task<IReadOnlyList<LocationResponse>> GetLocationsAsync(int userId);

    /// <summary>
    /// Adds a location, or returns the one that already has this name (ignoring case).
    /// </summary>
    Task<LocationResponse> AddLocationAsync(int userId, SaveLocationRequest request);

    /// <summary>Renames a location everywhere it's used.</summary>
    /// <exception cref="Exceptions.NotFoundException">The location isn't one of the user's.</exception>
    /// <exception cref="Exceptions.LocationNameTakenException">Another of their locations has this name.</exception>
    Task<LocationResponse> RenameLocationAsync(int userId, int locationId, SaveLocationRequest request);
}
