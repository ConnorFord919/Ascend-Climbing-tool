using Ascend.Api.Data;
using Ascend.Api.Dtos.BetaMaps;
using Ascend.Api.Dtos.HighPoints;
using Ascend.Api.Dtos.Photos;
using Ascend.Api.Exceptions;
using Ascend.Api.Models;
using Ascend.Api.Validation;
using Microsoft.EntityFrameworkCore;

namespace Ascend.Api.Services;

public class BetaMapService : IBetaMapService
{
    private readonly AppDbContext _db;
    private readonly IMediaService _media;
    private readonly IMediaStorage _storage;

    public BetaMapService(AppDbContext db, IMediaService media, IMediaStorage storage)
    {
        _db = db;
        _media = media;
        _storage = storage;
    }

    public async Task<BetaMapResponse> GetBetaMapAsync(int userId, int climbId, int? sessionId)
    {
        await _db.EnsureUserExistsAsync(userId);

        return await ToResponseAsync(await FindPlaceAsync(userId, climbId, sessionId));
    }

    public async Task<IReadOnlyList<BetaMapNode>> GetNodesShownInAsync(int climbId, Session session)
    {
        var latest = await _db.FindLatestSessionClimbAsync(climbId);
        var version = await FindShownAsync(climbId, session, session.Id == latest?.SessionId);
        return (version?.Nodes ?? []).OrderBy(n => n.Position).ToList();
    }

    public async Task<BetaMapResponse> SaveBetaMapAsync(
        int userId, int climbId, int? sessionId, SaveBetaMapRequest request)
    {
        await _db.EnsureUserExistsAsync(userId);

        var place = await FindPlaceAsync(userId, climbId, sessionId);
        var shown = place.Shown;
        var requested = request.Nodes!;
        // Nothing to change, such as when repeating a save whose answer got lost.
        if (IsSameDrawing(shown, requested))
        {
            return await ToResponseAsync(place);
        }

        if (request.Revision!.Value != (shown?.Revision ?? 0))
        {
            throw new BetaMapConflictException();
        }

        var existing = (shown?.Nodes ?? []).ToDictionary(n => n.NodeId);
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
                    Photos = CopyPhotos(before),
                };
            })
            .ToList();

        foreach (var node in requested.Where(n => n.NotePhotoIds is not null && !existing.ContainsKey(n.Id!.Value)))
        {
            nodes.First(n => n.NodeId == node.Id).Photos = await FindPhotosToPutBackAsync(userId, node);
        }

        return await SaveAsync(place, nodes);
    }

    public async Task<BetaMapResponse> SaveNodeTextAsync(
        int userId, int climbId, int? sessionId, Guid nodeId, SaveBetaMapNodeTextRequest request)
    {
        await _db.EnsureUserExistsAsync(userId);

        var place = await FindPlaceAsync(userId, climbId, sessionId);
        var shown = place.Shown;
        var node = shown?.Nodes.FirstOrDefault(n => n.NodeId == nodeId) ?? throw new NotFoundException("Node");
        // Nothing to change, such as when repeating a save whose answer got lost.
        if (node.Title == request.Title && node.Notes == request.Notes)
        {
            return await ToResponseAsync(place);
        }

        if (node.TextRevision != request.TextRevision!.Value)
        {
            throw new BetaMapConflictException();
        }

        var nodes = shown.Nodes.Select(Copy).ToList();
        var edited = nodes.First(n => n.NodeId == nodeId);
        edited.Title = request.Title!;
        edited.Notes = request.Notes!;
        edited.TextRevision++;

        return await SaveAsync(place, nodes);
    }

    public async Task<BetaMapResponse> AddNodePhotoAsync(
        int userId, int climbId, int? sessionId, Guid nodeId, UploadPhotoRequest request)
    {
        await _db.EnsureUserExistsAsync(userId);

        var place = await FindPlaceAsync(userId, climbId, sessionId);
        var shown = place.Shown;
        var node = shown?.Nodes.FirstOrDefault(n => n.NodeId == nodeId) ?? throw new NotFoundException("Node");
        var media = await _media.FindUploadAsync(userId, request.UploadId!.Value);
        if (media is not null)
        {
            if (node.Photos.Any(p => p.MediaId == media.Id))
            {
                return await ToResponseAsync(place); // a retry of an upload that had worked
            }

            if (await IsUsedElsewhereAsync(media, nodeId))
            {
                throw new UploadIdReusedException();
            }
        }

        // Before the photo is stored, so one that can't be added isn't.
        if (node.Photos.Count >= ValidationRules.BetaMapNodeMaxPhotos)
        {
            throw new BetaMapNodePhotoLimitException();
        }

        media = await _media.SavePhotoAsync(userId, request);
        var nodes = shown.Nodes.Select(Copy).ToList();
        nodes.First(n => n.NodeId == nodeId).Photos.Add(new BetaMapNodePhoto { MediaId = media.Id });

        return await SaveAsync(place, nodes);
    }

    // Cleanup deletes the photo and its files, unless another version still has it.
    public async Task<BetaMapResponse> DeleteNodePhotoAsync(
        int userId, int climbId, int? sessionId, Guid nodeId, int photoId)
    {
        await _db.EnsureUserExistsAsync(userId);

        var place = await FindPlaceAsync(userId, climbId, sessionId);
        var shown = place.Shown;
        var node = shown?.Nodes.FirstOrDefault(n => n.NodeId == nodeId) ?? throw new NotFoundException("Node");
        if (node.Photos.All(p => p.MediaId != photoId))
        {
            return await ToResponseAsync(place);
        }

        var nodes = shown.Nodes.Select(Copy).ToList();
        nodes.First(n => n.NodeId == nodeId).Photos.RemoveAll(p => p.MediaId == photoId);

        return await SaveAsync(place, nodes);
    }

    public async Task<BetaMapPresence> FindMapsAsync(int climbId)
    {
        var versions = await _db.BetaMapVersions
            .Where(v => v.ClimbId == climbId)
            .Select(v => new { v.SessionClimbId, v.IsStarting, HasNodes = v.Nodes.Any() })
            .ToListAsync();
        var sessionClimbIds = await _db.SessionClimbs
            .Where(sc => sc.ClimbId == climbId)
            .OrderBy(sc => sc.Session.Date)
            .ThenBy(sc => sc.SessionId)
            .Select(sc => sc.Id)
            .ToListAsync();

        // As in FindShownAsync: each session shows its own version, or else the one before it,
        // and the latest session a map left over from a deleted one.
        var leftOver = versions.FirstOrDefault(v => v.SessionClimbId == null && !v.IsStarting);
        var hasMap = versions.Any(v => v.IsStarting && v.HasNodes);
        var withMap = new HashSet<int>();
        foreach (var id in sessionClimbIds)
        {
            hasMap = versions.FirstOrDefault(v => v.SessionClimbId == id)?.HasNodes ?? hasMap;
            if (id == sessionClimbIds[^1])
            {
                hasMap = leftOver?.HasNodes ?? hasMap;
            }

            if (hasMap)
            {
                withMap.Add(id);
            }
        }

        var hasCurrent = sessionClimbIds.Count > 0 ? hasMap : leftOver?.HasNodes ?? hasMap;
        return new BetaMapPresence(hasCurrent, withMap);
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
            else if (next is not null || await _db.BetaMapVersions.AnyAsync(
                v => v.ClimbId == version.ClimbId && v.SessionClimbId == null && !v.IsStarting))
            {
                // Only this session shows it: a map left over from a later one is the current map.
                _db.BetaMapVersions.Remove(version);
            }
            else
            {
                owner.CurrentValue = null; // the current map: kept until its next edit moves it
            }
        }
    }

    private async Task<Climb> FindClimbAsync(int userId, int climbId)
    {
        var climb = await _db.Climbs.FirstOrDefaultAsync(c => c.Id == climbId && c.UserId == userId)
            ?? throw new NotFoundException("Climb");
        // One that stopped being a project keeps its map, for if it is made one again.
        return climb.IsProject ? climb : throw new NotAProjectException();
    }

    private async Task<List<BetaMapNodePhoto>> FindPhotosToPutBackAsync(int userId, SaveBetaMapNodeRequest node)
    {
        var media = await _db.Media
            .Where(m => m.UserId == userId && node.NotePhotoIds!.Contains(m.Id))
            .OrderBy(m => m.Id)
            .Take(ValidationRules.BetaMapNodeMaxPhotos)
            .ToListAsync();
        var photos = new List<BetaMapNodePhoto>();
        foreach (var photo in media)
        {
            if (!await IsUsedElsewhereAsync(photo, node.Id!.Value))
            {
                photos.Add(new BetaMapNodePhoto { MediaId = photo.Id });
            }
        }

        return photos;
    }

    // The same node may have it in another version.
    private async Task<bool> IsUsedElsewhereAsync(Media media, Guid nodeId) =>
        media.ClimbId is not null
        || await _db.Blocks.AnyAsync(b => b.MediaId == media.Id)
        || await _db.BetaMapNodes.AnyAsync(n => n.MediaId == media.Id)
        || await _db.BetaMapNodePhotos.AnyAsync(p => p.MediaId == media.Id && p.NodeId != nodeId)
        || await _db.HighPointPhotos.AnyAsync(p => p.MediaId == media.Id);

    // Where a request reads and saves: the climb's entry in the given session, or else in its
    // latest one. SessionClimb is null if it is in none, which is the starting version.
    // LastRevision is the climb's highest from before Shown was read.
    private sealed record Place(
        Climb Climb,
        SessionClimb? SessionClimb,
        bool IsLatest,
        bool IsSessionGiven,
        int LastRevision,
        BetaMapVersion? Shown);

    private async Task<Place> FindPlaceAsync(int userId, int climbId, int? sessionId)
    {
        var climb = await FindClimbAsync(userId, climbId);
        var latest = await _db.FindLatestSessionClimbAsync(climbId);
        var sessionClimb = sessionId is null || sessionId == latest?.SessionId
            ? latest
            : await _db.FindSessionClimbAsync(climbId, sessionId.Value) ?? throw new NotFoundException("Session");
        var isLatest = sessionClimb?.Id == latest?.Id;
        // Before the map itself: an edit saved after this, even in another session, then takes
        // the revision that a save based on this map would, which makes that save a conflict.
        var lastRevision = await FindLastRevisionAsync(climbId);
        return new Place(
            climb,
            sessionClimb,
            isLatest,
            sessionId is not null,
            lastRevision,
            await FindShownAsync(climbId, sessionClimb?.Session, isLatest));
    }

    // A session's own version, or else the most recent one before it, or else the starting one.
    // A map left over from a deleted session comes first in the latest session (or in none).
    private Task<BetaMapVersion?> FindShownAsync(int climbId, Session? session, bool isLatest)
    {
        var versions = _db.BetaMapVersions
            .Include(v => v.Nodes).ThenInclude(n => n.Media)
            .Include(v => v.Nodes).ThenInclude(n => n.Photos).ThenInclude(p => p.Media)
            .Where(v => v.ClimbId == climbId);
        if (session is not null && !isLatest)
        {
            versions = versions.Where(v => v.IsStarting
                || v.SessionClimb!.Session.Date < session.Date
                || (v.SessionClimb.Session.Date == session.Date && v.SessionClimb.SessionId <= session.Id));
        }

        return versions
            .OrderByDescending(v => v.SessionClimbId == null && !v.IsStarting) // the one left over first
            .ThenBy(v => v.IsStarting) // the starting version last
            .ThenByDescending(v => v.SessionClimb!.Session.Date)
            .ThenByDescending(v => v.SessionClimb!.SessionId)
            .FirstOrDefaultAsync();
    }

    private async Task<int> FindLastRevisionAsync(int climbId) =>
        await _db.BetaMapVersions.Where(v => v.ClimbId == climbId).MaxAsync(v => (int?)v.Revision) ?? 0;

    // Saves the given nodes in the session's own version, which is made if it has none yet.
    private async Task<BetaMapResponse> SaveAsync(Place place, List<BetaMapNode> nodes)
    {
        var climbId = place.Climb.Id;
        var shown = place.Shown;
        var sessionClimbId = place.SessionClimb?.Id;
        var isLeftOver = shown is { SessionClimbId: null, IsStarting: false };
        var now = DateTime.UtcNow;
        var version = await _db.BetaMapVersions
            .Include(v => v.Nodes).ThenInclude(n => n.Photos)
            .FirstOrDefaultAsync(v => v.ClimbId == climbId
                && (sessionClimbId == null ? v.IsStarting : v.SessionClimbId == sessionClimbId));
        if (version is not null && version.Id != shown?.Id && !isLeftOver)
        {
            // Another edit made this version after the map was read.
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

        // A map left over from a deleted session has now moved to this version.
        if (isLeftOver)
        {
            _db.BetaMapVersions.Remove(shown!);
        }

        version.Revision = place.LastRevision + 1;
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

        return await ToResponseAsync(place with
        {
            LastRevision = version.Revision,
            Shown = await FindShownAsync(climbId, place.SessionClimb?.Session, place.IsLatest),
        });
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
            row.Photos.RemoveAll(p => node.Photos.All(other => other.MediaId != p.MediaId));
            row.Photos.AddRange(node.Photos.Where(p => row.Photos.All(other => other.MediaId != p.MediaId)).ToList());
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
        Photos = CopyPhotos(node),
    };

    private static List<BetaMapNodePhoto> CopyPhotos(BetaMapNode? node) =>
        (node?.Photos ?? []).Select(p => new BetaMapNodePhoto { MediaId = p.MediaId }).ToList();

    private static bool IsSameDrawing(BetaMapVersion? shown, List<SaveBetaMapNodeRequest> requested) =>
        (shown?.Nodes ?? [])
            .OrderBy(n => n.Position)
            .Select(n => ((Guid?)n.NodeId, (int?)n.MediaId, (double?)n.X, (double?)n.Y))
            .SequenceEqual(requested.Select(n => (n.Id, n.PhotoId, n.X, n.Y)));

    private async Task<BetaMapResponse> ToResponseAsync(Place place)
    {
        var (climb, sessionClimb, _, isSessionGiven, lastRevision, shown) = place;
        var climbPhotos = await _db.Media
            .Where(m => m.ClimbId == climb.Id && m.UserId == climb.UserId)
            .ToListAsync();
        var nodes = (shown?.Nodes ?? []).OrderBy(n => n.Position).ToList();
        var photos = climbPhotos.Concat(nodes.Select(n => n.Media)).DistinctBy(m => m.Id).OrderBy(m => m.Id).ToList();
        var session = sessionClimb is null
            ? null
            : new BetaMapSessionResponse { Id = sessionClimb.SessionId, Date = sessionClimb.Session.Date };
        var highPoint = sessionClimb is null
            ? null
            : await _db.FindHighPointShownInAsync(climb.Id, sessionClimb.Session);
        return new BetaMapResponse
        {
            Climb = climb.ToResponse(),
            Revision = shown?.Revision ?? 0,
            LastRevision = lastRevision,
            Session = isSessionGiven ? session : null,
            SavesTo = session,
            HighPoint = highPoint?.ToResponse(nodes, _storage),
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
                    Photos = n.Photos.OrderBy(p => p.MediaId).Select(p => p.Media.ToResponse(_storage)).ToList(),
                })
                .ToList(),
        };
    }
}
