using Ascend.Api.Data;
using Ascend.Api.Dtos.BetaMaps;
using Ascend.Api.Exceptions;
using Ascend.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Ascend.Api.Services;

public class BetaMapService : IBetaMapService
{
    private readonly AppDbContext _db;
    private readonly IMediaStorage _storage;

    public BetaMapService(AppDbContext db, IMediaStorage storage)
    {
        _db = db;
        _storage = storage;
    }

    public async Task<BetaMapResponse> GetBetaMapAsync(int userId, int climbId, int? sessionId)
    {
        await _db.EnsureUserExistsAsync(userId);

        var climb = await FindClimbAsync(userId, climbId);
        var latest = await FindLatestSessionAsync(climbId);
        if (sessionId is null)
        {
            return await ToResponseAsync(climb, await FindCurrentAsync(climbId), latest);
        }

        var session = await _db.Sessions.FirstOrDefaultAsync(
            s => s.Id == sessionId && s.UserId == userId && s.Climbs.Any(sc => sc.ClimbId == climbId))
            ?? throw new NotFoundException("Session");
        if (session.Id == latest!.SessionId)
        {
            var response = await ToResponseAsync(climb, await FindCurrentAsync(climbId), latest);
            response.Session = ToResponse(session);
            return response;
        }

        return ToOlderResponse(climb, session, await FindVersionShownInAsync(climbId, session), latest.Session);
    }

    public async Task<BetaMapResponse> SaveBetaMapAsync(int userId, int climbId, SaveBetaMapRequest request)
    {
        await _db.EnsureUserExistsAsync(userId);

        var climb = await FindClimbAsync(userId, climbId);
        var latest = await FindLatestSessionAsync(climbId);
        var current = await FindCurrentAsync(climbId);
        var requested = request.Nodes!;
        // Nothing to change, such as when repeating a save whose answer got lost.
        if (IsSameDrawing(current, requested))
        {
            return await ToResponseAsync(climb, current, latest);
        }

        if (request.Revision!.Value != (current?.Revision ?? 0))
        {
            throw new BetaMapConflictException();
        }

        var existing = (current?.Nodes ?? []).ToDictionary(n => n.NodeId);
        var climbPhotoIds = await _db.Media
            .Where(m => m.ClimbId == climbId && m.UserId == userId)
            .Select(m => m.Id)
            .ToListAsync();
        var nodes = requested
            .Select((node, index) =>
            {
                var before = existing.GetValueOrDefault(node.Id!.Value);
                // A node may stay on a photo that was removed, but none can be added to one.
                if (before?.MediaId != node.PhotoId && !climbPhotoIds.Contains(node.PhotoId!.Value))
                {
                    throw new NotFoundException("Photo");
                }

                return new BetaMapNode
                {
                    NodeId = node.Id.Value,
                    MediaId = node.PhotoId!.Value,
                    Position = index,
                    X = node.X!.Value,
                    Y = node.Y!.Value,
                    Title = before?.Title ?? string.Empty,
                    Notes = before?.Notes ?? string.Empty,
                    TextRevision = before?.TextRevision ?? 0,
                };
            })
            .ToList();

        await SaveAsync(climbId, current, latest, nodes);
        return await ToResponseAsync(climb, await FindCurrentAsync(climbId), latest);
    }

    public async Task<BetaMapResponse> SaveNodeTextAsync(
        int userId, int climbId, Guid nodeId, SaveBetaMapNodeTextRequest request)
    {
        await _db.EnsureUserExistsAsync(userId);

        var climb = await FindClimbAsync(userId, climbId);
        var latest = await FindLatestSessionAsync(climbId);
        var current = await FindCurrentAsync(climbId);
        var node = current?.Nodes.FirstOrDefault(n => n.NodeId == nodeId) ?? throw new NotFoundException("Node");
        // Nothing to change, such as when repeating a save whose answer got lost.
        if (node.Title == request.Title && node.Notes == request.Notes)
        {
            return await ToResponseAsync(climb, current, latest);
        }

        if (node.TextRevision != request.TextRevision!.Value)
        {
            throw new BetaMapConflictException();
        }

        var nodes = current.Nodes.Select(Copy).ToList();
        var edited = nodes.First(n => n.NodeId == nodeId);
        edited.Title = request.Title!;
        edited.Notes = request.Notes!;
        edited.TextRevision++;

        await SaveAsync(climbId, current, latest, nodes);
        return await ToResponseAsync(climb, await FindCurrentAsync(climbId), latest);
    }

    public async Task ReleaseVersionsAsync(IReadOnlyCollection<int> sessionClimbIds)
    {
        var versions = await _db.BetaMapVersions
            .Where(v => v.SessionClimbId != null && sessionClimbIds.Contains(v.SessionClimbId.Value))
            .ToListAsync();
        foreach (var version in versions)
        {
            var session = await _db.SessionClimbs
                .Where(sc => sc.Id == version.SessionClimbId)
                .Select(sc => new { sc.Session.Date, sc.SessionId })
                .FirstAsync();
            var next = await _db.SessionClimbs
                .Where(sc => sc.ClimbId == version.ClimbId
                    && (sc.Session.Date > session.Date
                        || (sc.Session.Date == session.Date && sc.SessionId > session.SessionId)))
                .OrderBy(sc => sc.Session.Date)
                .ThenBy(sc => sc.SessionId)
                .Select(sc => new { sc.Id, HasVersion = _db.BetaMapVersions.Any(v => v.SessionClimbId == sc.Id) })
                .FirstOrDefaultAsync();

            // Set through the entry, so EF sees it before the caller removes the session.
            var owner = _db.Entry(version).Property(v => v.SessionClimbId);
            if (next is { HasVersion: false })
            {
                // It has been showing this version, so it takes it over.
                owner.CurrentValue = next.Id;
            }
            else if (await _db.BetaMapVersions.AnyAsync(
                v => v.ClimbId == version.ClimbId && v.Revision > version.Revision))
            {
                _db.BetaMapVersions.Remove(version);
            }
            else
            {
                owner.CurrentValue = null; // the current map: kept until its next edit moves it
            }
        }
    }

    private async Task<Climb> FindClimbAsync(int userId, int climbId) =>
        await _db.Climbs.FirstOrDefaultAsync(c => c.Id == climbId && c.UserId == userId)
        ?? throw new NotFoundException("Climb");

    private Task<SessionClimb?> FindLatestSessionAsync(int climbId) =>
        _db.SessionClimbs
            .Include(sc => sc.Session)
            .Where(sc => sc.ClimbId == climbId)
            .OrderByDescending(sc => sc.Session.Date)
            .ThenByDescending(sc => sc.SessionId)
            .FirstOrDefaultAsync();

    private Task<BetaMapVersion?> FindCurrentAsync(int climbId) =>
        _db.BetaMapVersions
            .Include(v => v.Nodes).ThenInclude(n => n.Media)
            .Where(v => v.ClimbId == climbId)
            .OrderByDescending(v => v.Revision)
            .FirstOrDefaultAsync();

    // For a session that isn't the latest: its own version, or else the one before it.
    private Task<BetaMapVersion?> FindVersionShownInAsync(int climbId, Session session) =>
        _db.BetaMapVersions
            .AsNoTracking()
            .Include(v => v.Nodes).ThenInclude(n => n.Media)
            .Where(v => v.ClimbId == climbId
                && (v.IsStarting
                    || v.SessionClimb!.Session.Date < session.Date
                    || (v.SessionClimb.Session.Date == session.Date && v.SessionClimb.SessionId <= session.Id)))
            .OrderBy(v => v.IsStarting) // the starting version last
            .ThenByDescending(v => v.SessionClimb!.Session.Date)
            .ThenByDescending(v => v.SessionClimb!.SessionId)
            .FirstOrDefaultAsync();

    // Makes the given nodes the current map, in the version of the latest session.
    private async Task SaveAsync(
        int climbId, BetaMapVersion? current, SessionClimb? latest, List<BetaMapNode> nodes)
    {
        var sessionClimbId = latest?.Id;
        var now = DateTime.UtcNow;
        var version = await _db.BetaMapVersions
            .Include(v => v.Nodes)
            .FirstOrDefaultAsync(v => v.ClimbId == climbId
                && (sessionClimbId == null ? v.IsStarting : v.SessionClimbId == sessionClimbId));
        if (version?.Revision > (current?.Revision ?? 0))
        {
            // Another edit was saved here after the current map was read.
            throw new BetaMapConflictException();
        }

        if (version is null)
        {
            version = new BetaMapVersion
            {
                ClimbId = climbId,
                SessionClimbId = sessionClimbId,
                IsStarting = sessionClimbId is null,
                CreatedAt = now,
            };
            _db.BetaMapVersions.Add(version);
        }

        // A current map left over from a deleted session has now moved to this version.
        if (current is { SessionClimbId: null, IsStarting: false })
        {
            _db.BetaMapVersions.Remove(current);
        }

        version.Revision = (current?.Revision ?? 0) + 1;
        version.UpdatedAt = now;
        ReplaceNodes(version, nodes);
        try
        {
            await _db.SaveChangesAsync();
        }
        // Another edit got there first: either to this version, or by taking the same revision.
        catch (DbUpdateException ex) when (ex is DbUpdateConcurrencyException || ex.IsUniqueViolation())
        {
            throw new BetaMapConflictException();
        }
    }

    // Changes the rows that are already there, because EF can't replace one with the same key.
    private static void ReplaceNodes(BetaMapVersion version, List<BetaMapNode> nodes)
    {
        var existing = version.Nodes.ToDictionary(n => n.NodeId);
        var kept = nodes.Select(n => n.NodeId).ToHashSet();
        version.Nodes.RemoveAll(n => !kept.Contains(n.NodeId));
        foreach (var node in nodes)
        {
            if (!existing.TryGetValue(node.NodeId, out var row))
            {
                version.Nodes.Add(node);
                continue;
            }

            row.MediaId = node.MediaId;
            row.Position = node.Position;
            row.X = node.X;
            row.Y = node.Y;
            row.Title = node.Title;
            row.Notes = node.Notes;
            row.TextRevision = node.TextRevision;
        }
    }

    private static BetaMapNode Copy(BetaMapNode node) => new()
    {
        NodeId = node.NodeId,
        MediaId = node.MediaId,
        Position = node.Position,
        X = node.X,
        Y = node.Y,
        Title = node.Title,
        Notes = node.Notes,
        TextRevision = node.TextRevision,
    };

    private static bool IsSameDrawing(BetaMapVersion? current, List<SaveBetaMapNodeRequest> requested) =>
        (current?.Nodes ?? [])
            .OrderBy(n => n.Position)
            .Select(n => ((Guid?)n.NodeId, (int?)n.MediaId, (double?)n.X, (double?)n.Y))
            .SequenceEqual(requested.Select(n => (n.Id, n.PhotoId, n.X, n.Y)));

    private async Task<BetaMapResponse> ToResponseAsync(Climb climb, BetaMapVersion? current, SessionClimb? latest)
    {
        var climbPhotos = await _db.Media
            .Where(m => m.ClimbId == climb.Id && m.UserId == climb.UserId)
            .ToListAsync();
        var response = ToResponse(climb, current, climbPhotos);
        response.IsCurrent = true;
        response.Revision = current?.Revision ?? 0;
        response.SavesTo = latest is null ? null : ToResponse(latest.Session);
        return response;
    }

    private BetaMapResponse ToOlderResponse(Climb climb, Session session, BetaMapVersion? version, Session latest)
    {
        var response = ToResponse(climb, version, []);
        response.Revision = version?.Revision ?? 0;
        response.Session = ToResponse(session);
        response.SavesTo = ToResponse(latest);
        return response;
    }

    private static BetaMapSessionResponse ToResponse(Session session) => new() { Id = session.Id, Date = session.Date };

    private BetaMapResponse ToResponse(Climb climb, BetaMapVersion? version, IEnumerable<Media> climbPhotos)
    {
        var nodes = (version?.Nodes ?? []).OrderBy(n => n.Position).ToList();
        var photos = climbPhotos.Concat(nodes.Select(n => n.Media)).DistinctBy(m => m.Id).OrderBy(m => m.Id).ToList();
        return new BetaMapResponse
        {
            Climb = climb.ToResponse(),
            Photos = photos.Select(m => m.ToResponse(_storage)).ToList(),
            RemovedPhotoIds = photos.Where(m => m.ClimbId != climb.Id).Select(m => m.Id).ToList(),
            Nodes = nodes
                .Select(n => new BetaMapNodeResponse
                {
                    Id = n.NodeId,
                    PhotoId = n.MediaId,
                    X = n.X,
                    Y = n.Y,
                    Title = n.Title,
                    Notes = n.Notes,
                    TextRevision = n.TextRevision,
                })
                .ToList(),
        };
    }
}
