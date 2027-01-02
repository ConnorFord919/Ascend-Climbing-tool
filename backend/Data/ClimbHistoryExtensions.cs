using Ascend.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Ascend.Api.Data;

// A climb's sessions are in order of date, then id.
public static class ClimbHistoryExtensions
{
    /// <summary>The climb's entry in its latest session, or null if it is in none.</summary>
    public static Task<SessionClimb?> FindLatestSessionClimbAsync(this AppDbContext db, int climbId) =>
        db.SessionClimbs
            .Include(sc => sc.Session)
            .Where(sc => sc.ClimbId == climbId)
            .OrderByDescending(sc => sc.Session.Date)
            .ThenByDescending(sc => sc.SessionId)
            .FirstOrDefaultAsync();

    /// <summary>The climb's entry in a session, or null if it isn't in it.</summary>
    public static Task<SessionClimb?> FindSessionClimbAsync(this AppDbContext db, int climbId, int sessionId) =>
        db.SessionClimbs
            .Include(sc => sc.Session)
            .FirstOrDefaultAsync(sc => sc.ClimbId == climbId && sc.SessionId == sessionId);

    /// <summary>The highpoint as it was in a session: its own, or else the last one set before it.</summary>
    public static Task<HighPoint?> FindHighPointShownInAsync(this AppDbContext db, int climbId, Session session) =>
        db.HighPoints
            .Include(h => h.Photos).ThenInclude(p => p.Media)
            .Where(h => h.SessionClimb.ClimbId == climbId
                && (h.SessionClimb.Session.Date < session.Date
                    || (h.SessionClimb.Session.Date == session.Date && h.SessionClimb.SessionId <= session.Id)))
            .OrderByDescending(h => h.SessionClimb.Session.Date)
            .ThenByDescending(h => h.SessionClimb.SessionId)
            .FirstOrDefaultAsync();
}
