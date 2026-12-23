using Ascend.Api.Data;
using Ascend.Api.Dtos.Locations;
using Ascend.Api.Exceptions;
using Ascend.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Ascend.Api.Services;

public class LocationService : ILocationService
{
    private readonly AppDbContext _db;

    public LocationService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<IReadOnlyList<LocationResponse>> GetLocationsAsync(int userId)
    {
        await _db.EnsureUserExistsAsync(userId);

        return await _db.Locations
            .Where(l => l.UserId == userId)
            .OrderBy(l => l.Name)
            .Select(l => new LocationResponse { Id = l.Id, Name = l.Name })
            .ToListAsync();
    }

    public async Task<LocationResponse> AddLocationAsync(int userId, SaveLocationRequest request)
    {
        await _db.EnsureUserExistsAsync(userId);

        var existing = await FindByNameAsync(userId, request.Name);
        if (existing is not null)
        {
            return existing;
        }

        var location = new Location { UserId = userId, Name = request.Name };
        _db.Locations.Add(location);
        try
        {
            await _db.SaveChangesAsync();
        }
        catch (DbUpdateException ex) when (ex.IsUniqueViolation())
        {
            // The same name was added between the check above and this insert.
            existing = await FindByNameAsync(userId, request.Name);
            if (existing is null)
            {
                throw;
            }

            return existing;
        }

        return new LocationResponse { Id = location.Id, Name = location.Name };
    }

    public async Task<LocationResponse> RenameLocationAsync(int userId, int locationId, SaveLocationRequest request)
    {
        await _db.EnsureUserExistsAsync(userId);

        // Only null when no id is given.
        var location = (await _db.FindLocationAsync(userId, locationId))!;
        location.Name = request.Name;
        try
        {
            await _db.SaveChangesAsync();
        }
        catch (DbUpdateException ex) when (ex.IsUniqueViolation())
        {
            throw new LocationNameTakenException();
        }

        return new LocationResponse { Id = location.Id, Name = location.Name };
    }

    // The column's NOCASE collation makes this ignore case.
    private Task<LocationResponse?> FindByNameAsync(int userId, string name) =>
        _db.Locations
            .Where(l => l.UserId == userId && l.Name == name)
            .Select(l => new LocationResponse { Id = l.Id, Name = l.Name })
            .FirstOrDefaultAsync();
}
