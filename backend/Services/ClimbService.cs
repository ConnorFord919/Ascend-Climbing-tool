using Ascend.Api.Data;
using Ascend.Api.Dtos.Climbs;
using Ascend.Api.Dtos.Photos;
using Ascend.Api.Exceptions;
using Ascend.Api.Models;
using Ascend.Api.Validation;
using Microsoft.EntityFrameworkCore;

namespace Ascend.Api.Services;

public class ClimbService : IClimbService
{
    private readonly AppDbContext _db;
    private readonly IMediaService _media;
    private readonly IMediaStorage _storage;
    private readonly IBetaMapService _betaMaps;

    public ClimbService(AppDbContext db, IMediaService media, IMediaStorage storage, IBetaMapService betaMaps)
    {
        _db = db;
        _media = media;
        _storage = storage;
        _betaMaps = betaMaps;
    }

    public async Task<IReadOnlyList<ClimbResponse>> GetClimbsAsync(int userId, bool? isProject, bool? isSent)
    {
        await _db.EnsureUserExistsAsync(userId);

        var climbs = await _db.Climbs
            .AsNoTracking()
            .Where(c => c.UserId == userId && (isProject == null || c.IsProject == isProject))
            .Where(c => isSent == null || isSent == (c.IsProject
                ? c.ProjectStatus == ProjectStatus.Sent
                : _db.SessionClimbs.Any(sc => sc.ClimbId == c.Id && sc.Sent)))
            .OrderByDescending(c => c.Id)
            .ToListAsync();

        return climbs.Select(c => c.ToResponse()).ToList();
    }

    public async Task<IReadOnlyList<LogbookEntryResponse>> GetLogbookAsync(int userId)
    {
        await _db.EnsureUserExistsAsync(userId);

        // Every session of each sent climb, not just the sends: earlier attempts rule out a flash.
        var history = await _db.SessionClimbs
            .AsNoTracking()
            .Include(sc => sc.Climb)
            .Include(sc => sc.Session)
            .Where(sc => sc.Session.UserId == userId
                && _db.SessionClimbs.Any(send => send.ClimbId == sc.ClimbId && send.Sent))
            .OrderBy(sc => sc.Session.Date)
            .ThenBy(sc => sc.SessionId)
            .ToListAsync();

        return history
            .GroupBy(sc => sc.ClimbId)
            .Select(climbHistory => new LogbookEntryResponse
            {
                Climb = climbHistory.First().Climb.ToResponse(),
                // A climb can be sent again in later sessions; the first one counts.
                SentOn = climbHistory.First(sc => sc.Sent).Session.Date,
                Flashed = IsFlashed(climbHistory.ToList()),
            })
            .OrderByDescending(entry => entry.SentOn)
            .ThenByDescending(entry => entry.Climb.Id)
            .ToList();
    }

    public async Task<ClimbTimelineResponse> GetTimelineAsync(int userId, int climbId)
    {
        await _db.EnsureUserExistsAsync(userId);

        var climb = await _db.Climbs
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == climbId && c.UserId == userId)
            ?? throw new NotFoundException("Climb");
        var photos = await _db.Media
            .AsNoTracking()
            .Where(m => m.ClimbId == climbId && m.UserId == userId)
            .OrderBy(m => m.Id)
            .ToListAsync();
        var betaMapPhotoIds = await _db.Media
            .Where(m => m.ClimbId == climbId && m.UserId == userId && _db.BetaMapNodes.Any(n => n.MediaId == m.Id))
            .Select(m => m.Id)
            .ToListAsync();
        var entries = await _db.SessionClimbs
            .AsNoTracking()
            .Include(sc => sc.Session)
            .Include(sc => sc.Blocks)
            .Where(sc => sc.ClimbId == climbId && sc.Session.UserId == userId)
            .OrderBy(sc => sc.Session.Date)
            .ThenBy(sc => sc.SessionId)
            .ToListAsync();
        var highPoints = climb.IsProject ? await GetHighPointsAsync(climbId, entries) : [];
        var maps = await _betaMaps.FindMapsAsync(climbId);

        return new ClimbTimelineResponse
        {
            Climb = climb.ToResponse(),
            Flashed = IsFlashed(entries),
            Photos = photos.Select(m => m.ToResponse(_storage)).ToList(),
            BetaMapPhotoIds = betaMapPhotoIds,
            HasBetaMap = maps.HasCurrent,
            Entries = entries
                .Select(sc => ToTimelineEntry(
                    sc, highPoints.GetValueOrDefault(sc.Id), maps.SessionClimbIds.Contains(sc.Id)))
                .ToList(),
        };
    }

    public async Task<ClimbResponse> CreateClimbAsync(int userId, CreateClimbRequest request)
    {
        await _db.EnsureUserExistsAsync(userId);

        var location = await _db.FindLocationAsync(userId, request.LocationId);
        var climb = request.ToClimb(userId, location);
        _db.Climbs.Add(climb);
        await _db.SaveChangesAsync();

        return climb.ToResponse();
    }

    public async Task<ClimbResponse> UpdateProjectStatusAsync(
        int userId, int climbId, UpdateProjectStatusRequest request)
    {
        await _db.EnsureUserExistsAsync(userId);

        var climb = await _db.Climbs.FirstOrDefaultAsync(c => c.Id == climbId && c.UserId == userId)
            ?? throw new NotFoundException("Climb");
        if (!climb.IsProject)
        {
            throw new NotAProjectException();
        }

        climb.ProjectStatus = request.ProjectStatus!.Value;
        climb.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        return climb.ToResponse();
    }

    public async Task<ClimbResponse> MakeProjectAsync(int userId, int climbId)
    {
        await _db.EnsureUserExistsAsync(userId);

        var climb = await _db.Climbs.FirstOrDefaultAsync(c => c.Id == climbId && c.UserId == userId)
            ?? throw new NotFoundException("Climb");
        if (climb.IsProject)
        {
            return climb.ToResponse();
        }

        if (await _db.SessionClimbs.AnyAsync(sc => sc.ClimbId == climbId && sc.Sent))
        {
            throw new ClimbAlreadySentException();
        }

        climb.IsProject = true;
        climb.ProjectStatus = ProjectStatus.Active;
        climb.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        return climb.ToResponse();
    }

    public async Task DeleteClimbAsync(int userId, int climbId)
    {
        await _db.EnsureUserExistsAsync(userId);

        var climb = await _db.Climbs.FirstOrDefaultAsync(c => c.Id == climbId && c.UserId == userId)
            ?? throw new NotFoundException("Climb");
        if (await _db.SessionClimbs.AnyAsync(sc => sc.ClimbId == climbId))
        {
            throw new ClimbInSessionException();
        }

        await RemoveWithPhotosAsync(climb);
        await _db.SaveChangesAsync();
    }

    public async Task DeleteProjectAsync(int userId, int climbId)
    {
        await _db.EnsureUserExistsAsync(userId);

        var climb = await _db.Climbs.FirstOrDefaultAsync(c => c.Id == climbId && c.UserId == userId)
            ?? throw new NotFoundException("Climb");
        if (!climb.IsProject)
        {
            throw new NotAProjectException();
        }

        if (!await _db.SessionClimbs.AnyAsync(sc => sc.ClimbId == climbId))
        {
            await RemoveWithPhotosAsync(climb);
        }
        else
        {
            climb.IsProject = false;
            climb.ProjectStatus = null;
            climb.UpdatedAt = DateTime.UtcNow;
        }

        await _db.SaveChangesAsync();
    }

    public async Task<PhotoResponse> AddPhotoAsync(int userId, int climbId, UploadPhotoRequest request)
    {
        await _db.EnsureUserExistsAsync(userId);

        if (!await _db.Climbs.AnyAsync(c => c.Id == climbId && c.UserId == userId))
        {
            throw new NotFoundException("Climb");
        }

        var media = await _media.FindUploadAsync(userId, request.UploadId!.Value);
        if (media is not null)
        {
            if (media.ClimbId == climbId)
            {
                return media.ToResponse(_storage); // a retry of an upload that had worked
            }

            if (media.ClimbId is not null
                || await _db.Blocks.AnyAsync(b => b.MediaId == media.Id)
                || await _db.BetaMapNodePhotos.AnyAsync(p => p.MediaId == media.Id)
                || await _db.HighPointPhotos.AnyAsync(p => p.MediaId == media.Id))
            {
                throw new UploadIdReusedException();
            }
        }

        if (await _db.Media.CountAsync(m => m.ClimbId == climbId) >= ValidationRules.ClimbMaxPhotos)
        {
            throw new ClimbPhotoLimitException();
        }

        media = await _media.SavePhotoAsync(userId, request);
        media.ClimbId = climbId;
        await _db.SaveChangesAsync();

        return media.ToResponse(_storage);
    }

    public async Task DeletePhotoAsync(int userId, int climbId, int photoId)
    {
        await _db.EnsureUserExistsAsync(userId);

        var media = await _db.Media.FirstOrDefaultAsync(
            m => m.Id == photoId && m.ClimbId == climbId && m.UserId == userId)
            ?? throw new NotFoundException("Photo");
        // Cleanup deletes it and its files, unless a version of the beta map still needs it.
        media.ClimbId = null;
        await _db.SaveChangesAsync();
    }

    // Leaves saving to the caller. The climb must be in no session.
    private async Task RemoveWithPhotosAsync(Climb climb)
    {
        var photos = await _db.Media.Where(m => m.ClimbId == climb.Id).ToListAsync();
        foreach (var photo in photos)
        {
            photo.ClimbId = null; // unused now, so cleanup deletes it and its files
        }

        _db.Climbs.Remove(climb);
    }

    // Takes one climb's whole history, oldest session first. Attempts after the first send
    // are repeats, so they don't undo a flash.
    private static bool IsFlashed(IReadOnlyList<SessionClimb> history)
    {
        var attempts = 0;
        foreach (var entry in history)
        {
            attempts += entry.Attempts;
            if (entry.Sent)
            {
                return attempts == 1;
            }
        }

        return false;
    }

    // By SessionClimb id, for the sessions that set or changed the highpoint.
    private async Task<Dictionary<int, ClimbTimelineHighPointResponse>> GetHighPointsAsync(
        int climbId, IReadOnlyList<SessionClimb> entries)
    {
        var highPoints = await _db.HighPoints
            .AsNoTracking()
            .Include(h => h.Photos).ThenInclude(p => p.Media)
            .Where(h => h.SessionClimb.ClimbId == climbId)
            .ToListAsync();
        var responses = new Dictionary<int, ClimbTimelineHighPointResponse>();
        foreach (var highPoint in highPoints)
        {
            BetaMapNode? node = null;
            var nodeIndex = -1;
            if (highPoint.NodeId is not null
                && entries.FirstOrDefault(sc => sc.Id == highPoint.SessionClimbId) is { } entry)
            {
                var nodes = await _betaMaps.GetNodesShownInAsync(climbId, entry.Session);
                nodeIndex = nodes.ToList().FindIndex(n => n.NodeId == highPoint.NodeId);
                node = nodes.ElementAtOrDefault(nodeIndex);
            }

            // Everything in it may have been removed again.
            if (node is not null || highPoint.Note.Trim() != string.Empty || highPoint.Photos.Count > 0)
            {
                responses[highPoint.SessionClimbId] = new ClimbTimelineHighPointResponse
                {
                    NodeNumber = node is null ? null : nodeIndex + 1,
                    NodeTitle = node?.Title,
                    Note = highPoint.Note,
                    Photos = highPoint.Photos.ToResponses(_storage),
                };
            }
        }

        return responses;
    }

    private ClimbTimelineEntryResponse ToTimelineEntry(
        SessionClimb sessionClimb, ClimbTimelineHighPointResponse? highPoint, bool hasBetaMap) => new()
    {
        SessionId = sessionClimb.SessionId,
        Date = sessionClimb.Session.Date,
        SessionTitle = sessionClimb.Session.Title,
        SessionLocationName = sessionClimb.Session.Location?.Name,
        Attempts = sessionClimb.Attempts,
        Sent = sessionClimb.Sent,
        HighPoint = highPoint,
        HasBetaMap = hasBetaMap,
        Blocks = sessionClimb.Blocks.ToResponses(_storage),
    };
}
