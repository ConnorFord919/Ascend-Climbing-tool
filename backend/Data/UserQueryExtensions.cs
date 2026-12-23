using Ascend.Api.Exceptions;
using Ascend.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Ascend.Api.Data;

public static class UserQueryExtensions
{
    /// <exception cref="UserNotFoundException">The user was deleted after their token was issued.</exception>
    public static async Task EnsureUserExistsAsync(this AppDbContext db, int userId)
    {
        if (!await db.Users.AnyAsync(u => u.Id == userId))
        {
            throw new UserNotFoundException();
        }
    }

    /// <summary>The user's location with this id, or null if no id is given.</summary>
    /// <exception cref="NotFoundException">The location doesn't exist or isn't the user's.</exception>
    public static async Task<Location?> FindLocationAsync(this AppDbContext db, int userId, int? locationId) =>
        locationId is null
            ? null
            : await db.Locations.FirstOrDefaultAsync(l => l.Id == locationId && l.UserId == userId)
                ?? throw new NotFoundException("Location");
}
