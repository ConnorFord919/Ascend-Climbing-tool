using Ascend.Api.Data;
using Ascend.Api.Dtos.Climbs;
using Ascend.Api.Dtos.Photos;
using Ascend.Api.Exceptions;
using Ascend.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Ascend.Api.Services;

public class ClimbService : IClimbService
{
    private readonly AppDbContext _db;
    private readonly IMediaService _media;
    private readonly IMediaStorage _storage;

    public ClimbService(AppDbContext db, IMediaService media, IMediaStorage storage)
    {
        _db = db;
        _media = media;
        _storage = storage;
    }

    public async Task<IReadOnlyList<ClimbResponse>> GetClimbsAsync(int userId, bool? isProject)
    {
        await _db.EnsureUserExistsAsync(userId);

        var climbs = await _db.Climbs
            .AsNoTracking()
            .Where(c => c.UserId == userId && (isProject == null || c.IsProject == isProject))
            .OrderByDescending(c => c.Id)
            .ToListAsync();

        return climbs.Select(c => c.ToResponse()).ToList();
    }

    public async Task<IReadOnlyList<LogbookEntryResponse>> GetLogbookAsync(int userId)
    {
        await _db.EnsureUserExistsAsync(userId);

        var sends = await _db.SessionClimbs
            .AsNoTracking()
            .Include(sc => sc.Climb)
            .Include(sc => sc.Session)
            .Where(sc => sc.Sent && sc.Session.UserId == userId)
            .ToListAsync();

        // A climb can be sent again in later sessions; the first one counts.
        return sends
            .GroupBy(sc => sc.ClimbId)
            .Select(climbSends => new LogbookEntryResponse
            {
                Climb = climbSends.First().Climb.ToResponse(),
                SentOn = climbSends.Min(sc => sc.Session.Date),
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
        var entries = await _db.SessionClimbs
            .AsNoTracking()
            .Include(sc => sc.Session)
            .Include(sc => sc.Blocks)
            .Where(sc => sc.ClimbId == climbId && sc.Session.UserId == userId)
            .OrderBy(sc => sc.Session.Date)
            .ThenBy(sc => sc.SessionId)
            .ToListAsync();

        return new ClimbTimelineResponse
        {
            Climb = climb.ToResponse(),
            Photos = photos.Select(m => m.ToResponse(_storage)).ToList(),
            Entries = entries.Select(ToTimelineEntry).ToList(),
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

    public async Task DeleteProjectAsync(int userId, int climbId)
    {
        await _db.EnsureUserExistsAsync(userId);

        var climb = await _db.Climbs.FirstOrDefaultAsync(c => c.Id == climbId && c.UserId == userId)
            ?? throw new NotFoundException("Climb");
        if (!climb.IsProject)
        {
            throw new NotAProjectException();
        }

        var sessionClimbs = await _db.SessionClimbs.Where(sc => sc.ClimbId == climbId).ToListAsync();
        if (!sessionClimbs.Any(sc => sc.Sent))
        {
            var photos = await _db.Media.Where(m => m.ClimbId == climbId).ToListAsync();
            foreach (var photo in photos)
            {
                photo.ClimbId = null; // unused now, so cleanup deletes it and its files
            }
        }

        if (sessionClimbs.Count == 0)
        {
            _db.Climbs.Remove(climb);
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

            if (media.ClimbId is not null || await _db.Blocks.AnyAsync(b => b.MediaId == media.Id))
            {
                throw new UploadIdReusedException();
            }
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
        media.ClimbId = null; // unused now, so cleanup deletes it and its files
        await _db.SaveChangesAsync();
    }

    private ClimbTimelineEntryResponse ToTimelineEntry(SessionClimb sessionClimb) => new()
    {
        SessionId = sessionClimb.SessionId,
        Date = sessionClimb.Session.Date,
        SessionTitle = sessionClimb.Session.Title,
        SessionLocationName = sessionClimb.Session.Location?.Name,
        Attempts = sessionClimb.Attempts,
        Sent = sessionClimb.Sent,
        HighPoint = sessionClimb.HighPoint,
        Blocks = sessionClimb.Blocks.ToResponses(_storage),
    };
}
