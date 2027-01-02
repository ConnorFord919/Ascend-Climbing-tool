using Ascend.Api.Data;
using Ascend.Api.Dtos.HighPoints;
using Ascend.Api.Dtos.Photos;
using Ascend.Api.Exceptions;
using Ascend.Api.Models;
using Ascend.Api.Validation;
using Microsoft.EntityFrameworkCore;

namespace Ascend.Api.Services;

public class HighPointService : IHighPointService
{
    private readonly AppDbContext _db;
    private readonly IMediaService _media;
    private readonly IMediaStorage _storage;
    private readonly IBetaMapService _betaMaps;

    public HighPointService(AppDbContext db, IMediaService media, IMediaStorage storage, IBetaMapService betaMaps)
    {
        _db = db;
        _media = media;
        _storage = storage;
        _betaMaps = betaMaps;
    }

    public Task<HighPointResponse> MarkAsync(
        int userId, int climbId, int sessionId, MarkHighPointRequest request) =>
        ChangeAsync(userId, climbId, sessionId, (highPoint, nodes) =>
        {
            if (request.NodeId is not null && nodes.All(n => n.NodeId != request.NodeId))
            {
                throw new NotFoundException("Node");
            }

            // A mark on a node that was deleted doesn't count: its note is kept for the next one.
            var isMarked = nodes.Any(n => n.NodeId == highPoint.NodeId);
            if (isMarked && request.NodeId is not null && request.NodeId != highPoint.NodeId)
            {
                var hasDetails = highPoint.Note != string.Empty || highPoint.Photos.Count > 0;
                if (hasDetails
                    && (highPoint.NodeId != request.CurrentNodeId
                        || !highPoint.Photos.Select(p => p.MediaId).ToHashSet().SetEquals(request.CurrentPhotoIds!)
                        || highPoint.TextRevision != request.TextRevision!.Value))
                {
                    throw new HighPointConflictException();
                }

                highPoint.Note = string.Empty;
                highPoint.Photos.Clear();
                highPoint.TextRevision++;
            }

            highPoint.NodeId = request.NodeId;
        });

    public Task<HighPointResponse> SaveNoteAsync(
        int userId, int climbId, int sessionId, SaveHighPointNoteRequest request) =>
        ChangeAsync(userId, climbId, sessionId, (highPoint, _) =>
        {
            // Nothing to change, such as when repeating a save whose answer got lost.
            if (highPoint.Note == request.Note)
            {
                return;
            }

            if (highPoint.TextRevision != request.TextRevision!.Value)
            {
                throw new HighPointConflictException();
            }

            highPoint.Note = request.Note!;
            highPoint.TextRevision++;
        });

    public async Task<HighPointResponse> AddPhotoAsync(
        int userId, int climbId, int sessionId, UploadPhotoRequest request)
    {
        // Before the photo is stored, so one that can't be added isn't.
        var sessionClimb = await FindSessionClimbAsync(userId, climbId, sessionId);
        var media = await _media.FindUploadAsync(userId, request.UploadId!.Value);
        if (media is not null && await IsUsedElsewhereAsync(media, climbId))
        {
            throw new UploadIdReusedException();
        }

        var shown = await _db.FindHighPointShownInAsync(climbId, sessionClimb.Session);
        if (shown is not null)
        {
            EnsureRoomFor(shown, media?.Id);
        }

        var mediaId = (await _media.SavePhotoAsync(userId, request)).Id;
        return await ChangeAsync(userId, climbId, sessionId, (highPoint, _) =>
        {
            EnsureRoomFor(highPoint, mediaId);
            if (highPoint.Photos.All(p => p.MediaId != mediaId))
            {
                highPoint.Photos.Add(new HighPointPhoto { MediaId = mediaId });
            }
        });
    }

    // A photo that is already there always fits.
    private static void EnsureRoomFor(HighPoint highPoint, int? mediaId)
    {
        if (highPoint.Photos.Count >= ValidationRules.HighPointMaxPhotos
            && highPoint.Photos.All(p => p.MediaId != mediaId))
        {
            throw new HighPointPhotoLimitException();
        }
    }

    // Cleanup deletes the photo and its files, unless another session still has it.
    public Task<HighPointResponse> DeletePhotoAsync(int userId, int climbId, int sessionId, int photoId) =>
        ChangeAsync(userId, climbId, sessionId, (highPoint, _) =>
        {
            highPoint.Photos.RemoveAll(p => p.MediaId == photoId);
        });

    public async Task ReleaseAsync(IReadOnlyCollection<int> sessionClimbIds)
    {
        var highPoints = await _db.HighPoints
            .Where(h => sessionClimbIds.Contains(h.SessionClimbId))
            .ToListAsync();
        foreach (var highPoint in highPoints)
        {
            var released = await _db.SessionClimbs
                .Where(sc => sc.Id == highPoint.SessionClimbId)
                .Select(sc => new { sc.ClimbId, sc.Session.Date, sc.SessionId })
                .FirstAsync();
            var next = await _db.SessionClimbs
                .Where(sc => sc.ClimbId == released.ClimbId
                    && (sc.Session.Date > released.Date
                        || (sc.Session.Date == released.Date && sc.SessionId > released.SessionId)))
                .OrderBy(sc => sc.Session.Date)
                .ThenBy(sc => sc.SessionId)
                .Select(sc => new { sc.Id, HasOwn = _db.HighPoints.Any(h => h.SessionClimbId == sc.Id) })
                .FirstOrDefaultAsync();
            if (next is { HasOwn: false })
            {
                // Set through the entry, so EF sees it before the caller removes the session.
                _db.Entry(highPoint).Property(h => h.SessionClimbId).CurrentValue = next.Id;
            }
        }
    }

    // Applies a change to the highpoint of a session. If another change was
    // saved in the meantime, starts again from that one.
    private async Task<HighPointResponse> ChangeAsync(
        int userId, int climbId, int sessionId, Action<HighPoint, IReadOnlyList<BetaMapNode>> change)
    {
        try
        {
            return await TryChangeAsync(userId, climbId, sessionId, change);
        }
        catch (DbUpdateException ex) when (IsOvertaken(ex))
        {
            _db.ChangeTracker.Clear();
        }

        try
        {
            return await TryChangeAsync(userId, climbId, sessionId, change);
        }
        catch (DbUpdateException ex) when (IsOvertaken(ex))
        {
            throw new HighPointConflictException();
        }
    }

    private static bool IsOvertaken(DbUpdateException ex) =>
        ex is DbUpdateConcurrencyException || ex.IsUniqueViolation();

    private async Task<HighPointResponse> TryChangeAsync(
        int userId, int climbId, int sessionId, Action<HighPoint, IReadOnlyList<BetaMapNode>> change)
    {
        var sessionClimb = await FindSessionClimbAsync(userId, climbId, sessionId);
        var nodes = await _betaMaps.GetNodesShownInAsync(climbId, sessionClimb.Session);
        var shown = await _db.FindHighPointShownInAsync(climbId, sessionClimb.Session);
        var highPoint = shown;
        if (highPoint?.SessionClimbId != sessionClimb.Id)
        {
            // From an earlier session, which keeps its own.
            highPoint = new HighPoint
            {
                SessionClimbId = sessionClimb.Id,
                NodeId = shown?.NodeId,
                Note = shown?.Note ?? string.Empty,
                Photos = (shown?.Photos ?? []).Select(p => new HighPointPhoto { MediaId = p.MediaId }).ToList(),
                TextRevision = shown?.TextRevision ?? 0,
            };
        }

        var before = (highPoint.NodeId, highPoint.Note);
        var photosBefore = highPoint.Photos.ToList();
        change(highPoint, nodes);
        if (before != (highPoint.NodeId, highPoint.Note) || !photosBefore.SequenceEqual(highPoint.Photos))
        {
            highPoint.Revision++;
            if (highPoint.Id == 0)
            {
                _db.HighPoints.Add(highPoint);
            }

            await _db.SaveChangesAsync();
        }

        foreach (var photo in highPoint.Photos)
        {
            photo.Media ??= (await _db.Media.FindAsync(photo.MediaId))!;
        }

        return highPoint.ToResponse(nodes, _storage);
    }

    private async Task<SessionClimb> FindSessionClimbAsync(int userId, int climbId, int sessionId)
    {
        await _db.EnsureUserExistsAsync(userId);

        var climb = await _db.Climbs.FirstOrDefaultAsync(c => c.Id == climbId && c.UserId == userId)
            ?? throw new NotFoundException("Climb");
        if (!climb.IsProject)
        {
            throw new NotAProjectException();
        }

        return await _db.FindSessionClimbAsync(climbId, sessionId) ?? throw new NotFoundException("Session");
    }

    private async Task<bool> IsUsedElsewhereAsync(Media media, int climbId) =>
        media.ClimbId is not null
        || await _db.Blocks.AnyAsync(b => b.MediaId == media.Id)
        || await _db.BetaMapNodes.AnyAsync(n => n.MediaId == media.Id)
        || await _db.BetaMapNodePhotos.AnyAsync(p => p.MediaId == media.Id)
        || await _db.HighPoints.AnyAsync(
            h => h.Photos.Any(p => p.MediaId == media.Id) && h.SessionClimb.ClimbId != climbId);
}
