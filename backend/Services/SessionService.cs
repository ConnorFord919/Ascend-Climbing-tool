using Ascend.Api.Data;
using Ascend.Api.Dtos.Photos;
using Ascend.Api.Dtos.Sessions;
using Ascend.Api.Exceptions;
using Ascend.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Ascend.Api.Services;

public class SessionService : ISessionService
{
    private readonly AppDbContext _db;
    private readonly IMediaService _media;
    private readonly IMediaStorage _storage;
    private readonly IBetaMapService _betaMaps;
    private readonly IHighPointService _highPoints;

    public SessionService(
        AppDbContext db,
        IMediaService media,
        IMediaStorage storage,
        IBetaMapService betaMaps,
        IHighPointService highPoints)
    {
        _db = db;
        _media = media;
        _storage = storage;
        _betaMaps = betaMaps;
        _highPoints = highPoints;
    }

    public async Task<IReadOnlyList<SessionSummaryResponse>> GetSessionsAsync(int userId)
    {
        await _db.EnsureUserExistsAsync(userId);

        return await _db.Sessions
            .Where(s => s.UserId == userId)
            .OrderByDescending(s => s.Date)
            .ThenByDescending(s => s.Id)
            .Select(s => new SessionSummaryResponse
            {
                Id = s.Id,
                Date = s.Date,
                Title = s.Title,
                LocationName = s.Location == null ? null : s.Location.Name,
                DurationMinutes = s.DurationMinutes,
                ClimbCount = s.Climbs.Count,
                SentCount = s.Climbs.Count(sc => sc.Sent),
            })
            .ToListAsync();
    }

    public async Task<SessionResponse> GetSessionAsync(int userId, int sessionId)
    {
        await _db.EnsureUserExistsAsync(userId);

        return ToResponse(await FindWholeSessionAsync(userId, sessionId));
    }

    public async Task<SessionResponse> CreateSessionAsync(int userId, SaveSessionRequest request)
    {
        await _db.EnsureUserExistsAsync(userId);

        var now = DateTime.UtcNow;
        var session = new Session
        {
            UserId = userId,
            Date = request.Date!.Value,
            Title = request.Title,
            Location = await _db.FindLocationAsync(userId, request.LocationId),
            Rating = request.Rating,
            DurationMinutes = request.DurationMinutes,
            StartTime = request.StartTime,
            Temperature = request.Temperature,
            Humidity = request.Humidity,
            Friction = request.Friction,
            Blocks = [new Block { Type = BlockType.Text, CreatedAt = now }],
            CreatedAt = now,
            UpdatedAt = now,
        };
        _db.Sessions.Add(session);
        await _db.SaveChangesAsync();

        return ToResponse(session);
    }

    public async Task<SessionResponse> UpdateSessionAsync(int userId, int sessionId, SaveSessionRequest request)
    {
        await _db.EnsureUserExistsAsync(userId);

        var session = await FindWholeSessionAsync(userId, sessionId);
        session.Date = request.Date!.Value;
        session.Title = request.Title;
        session.Location = await _db.FindLocationAsync(userId, request.LocationId);
        session.Rating = request.Rating;
        session.DurationMinutes = request.DurationMinutes;
        session.StartTime = request.StartTime;
        session.Temperature = request.Temperature;
        session.Humidity = request.Humidity;
        session.Friction = request.Friction;
        session.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        return ToResponse(session);
    }

    public Task DeleteSessionAsync(int userId, int sessionId) =>
        RetryOnConflictAsync(() => TryDeleteSessionAsync(userId, sessionId));

    private async Task TryDeleteSessionAsync(int userId, int sessionId)
    {
        await _db.EnsureUserExistsAsync(userId);

        var session = await FindSessionAsync(userId, sessionId);
        // All of them, not just the sends: EF has to know them to move their maps and highpoints
        // to later sessions before it deletes this one.
        var sessionClimbs = await _db.SessionClimbs
            .Include(sc => sc.Climb)
            .Where(sc => sc.SessionId == sessionId)
            .ToListAsync();
        foreach (var send in sessionClimbs.Where(sc => sc.Sent))
        {
            await ReopenIfOnlySendAsync(send);
        }

        var sessionClimbIds = sessionClimbs.Select(sc => sc.Id).ToList();
        await _betaMaps.ReleaseVersionsAsync(sessionClimbIds);
        await _highPoints.ReleaseAsync(sessionClimbIds);

        // The database cascades to the session's climbs and blocks.
        _db.Sessions.Remove(session);
        await _db.SaveChangesAsync();
    }

    public async Task<SessionClimbResponse> AddClimbAsync(
        int userId, int sessionId, AddSessionClimbRequest request)
    {
        await _db.EnsureUserExistsAsync(userId);
        await FindSessionAsync(userId, sessionId);

        Climb climb;
        if (request.NewClimb is not null)
        {
            var location = await _db.FindLocationAsync(userId, request.NewClimb.LocationId);
            climb = request.NewClimb.ToClimb(userId, location);
        }
        else
        {
            climb = await _db.Climbs.FirstOrDefaultAsync(c => c.Id == request.ClimbId && c.UserId == userId)
                ?? throw new NotFoundException("Climb");
            if (await _db.SessionClimbs.AnyAsync(sc => sc.SessionId == sessionId && sc.ClimbId == climb.Id))
            {
                throw new ClimbAlreadyInSessionException();
            }
        }

        var lastPosition = await _db.SessionClimbs
            .Where(sc => sc.SessionId == sessionId)
            .MaxAsync(sc => (int?)sc.Position);
        var sessionClimb = new SessionClimb
        {
            SessionId = sessionId,
            Climb = climb,
            Position = (lastPosition ?? -1) + 1,
            Blocks = [new Block { SessionId = sessionId, Type = BlockType.Text, CreatedAt = DateTime.UtcNow }],
        };

        // One SaveChanges is one transaction, so a new climb is never left behind on its own.
        _db.SessionClimbs.Add(sessionClimb);
        try
        {
            await _db.SaveChangesAsync();
        }
        catch (DbUpdateException ex) when (ex.IsUniqueViolation())
        {
            // The same climb was added between the check above and this insert.
            throw new ClimbAlreadyInSessionException();
        }

        return ToResponse(sessionClimb, sessionClimb.Blocks);
    }

    public async Task<SessionClimbResponse> UpdateSessionClimbAsync(
        int userId, int sessionClimbId, UpdateSessionClimbRequest request)
    {
        await _db.EnsureUserExistsAsync(userId);

        var sessionClimb = await _db.SessionClimbs
            .Include(sc => sc.Climb)
            .Include(sc => sc.Blocks)
            .FirstOrDefaultAsync(sc => sc.Id == sessionClimbId && sc.Session.UserId == userId)
            ?? throw new NotFoundException("Session climb");
        // Only when Sent changes, so other edits don't complete a project the user has reopened.
        if (sessionClimb.Climb.IsProject && sessionClimb.Sent != request.Sent!.Value)
        {
            if (request.Sent.Value)
            {
                sessionClimb.Climb.ProjectStatus = ProjectStatus.Sent;
                sessionClimb.Climb.UpdatedAt = DateTime.UtcNow;
            }
            else
            {
                await ReopenIfOnlySendAsync(sessionClimb);
            }
        }

        sessionClimb.Attempts = request.Attempts!.Value;
        sessionClimb.Sent = request.Sent!.Value;
        await _db.SaveChangesAsync();

        return ToResponse(sessionClimb, sessionClimb.Blocks);
    }

    public Task DeleteSessionClimbAsync(int userId, int sessionClimbId) =>
        RetryOnConflictAsync(() => TryDeleteSessionClimbAsync(userId, sessionClimbId));

    private async Task TryDeleteSessionClimbAsync(int userId, int sessionClimbId)
    {
        await _db.EnsureUserExistsAsync(userId);

        var sessionClimb = await _db.SessionClimbs
            .Include(sc => sc.Climb)
            .FirstOrDefaultAsync(sc => sc.Id == sessionClimbId && sc.Session.UserId == userId)
            ?? throw new NotFoundException("Session climb");
        if (sessionClimb.Sent)
        {
            await ReopenIfOnlySendAsync(sessionClimb);
        }

        await _betaMaps.ReleaseVersionsAsync([sessionClimbId]);
        await _highPoints.ReleaseAsync([sessionClimbId]);
        _db.SessionClimbs.Remove(sessionClimb);
        await _db.SaveChangesAsync();
    }

    public async Task<BlockResponse> CreateBlockAsync(int userId, int sessionId, SaveBlockRequest request)
    {
        await _db.EnsureUserExistsAsync(userId);
        await FindSessionAsync(userId, sessionId);
        await EnsureClimbIsInSessionAsync(request.SessionClimbId, sessionId);

        var block = new Block
        {
            SessionId = sessionId,
            SessionClimbId = request.SessionClimbId,
            Type = BlockType.Text,
            Position = await NextBlockPositionAsync(sessionId, request.SessionClimbId),
            Text = request.Text!,
            CreatedAt = DateTime.UtcNow,
        };
        _db.Blocks.Add(block);
        await _db.SaveChangesAsync();

        return block.ToResponse(_storage);
    }

    public async Task<BlockResponse> AddPhotoAsync(int userId, int sessionId, UploadSessionPhotoRequest request)
    {
        await _db.EnsureUserExistsAsync(userId);
        await FindSessionAsync(userId, sessionId);
        await EnsureClimbIsInSessionAsync(request.SessionClimbId, sessionId);

        var uploadId = request.UploadId!.Value;
        if (await FindUploadedBlockAsync(userId, sessionId, uploadId) is { } existing)
        {
            return existing.ToResponse(_storage); // a retry of an upload that had worked
        }

        var media = await _media.SavePhotoAsync(userId, request);
        var block = new Block
        {
            SessionId = sessionId,
            SessionClimbId = request.SessionClimbId,
            Type = BlockType.Photo,
            Position = await NextBlockPositionAsync(sessionId, request.SessionClimbId),
            Media = media,
            CreatedAt = DateTime.UtcNow,
        };
        _db.Blocks.Add(block);
        try
        {
            await _db.SaveChangesAsync();
        }
        catch (DbUpdateException ex) when (ex.IsUniqueViolation())
        {
            // A retry of the same upload added the photo while this one was still going.
            _db.Entry(block).State = EntityState.Detached;
            block = await FindUploadedBlockAsync(userId, sessionId, uploadId)
                ?? throw new NotFoundException("Photo");
        }

        return block.ToResponse(_storage);
    }

    public async Task<BlockResponse> UpdateBlockAsync(int userId, int blockId, SaveBlockRequest request)
    {
        await _db.EnsureUserExistsAsync(userId);

        var block = await FindBlockAsync(userId, blockId);
        if (block.SessionClimbId != request.SessionClimbId)
        {
            await EnsureClimbIsInSessionAsync(request.SessionClimbId, block.SessionId);
            block.Position = await NextBlockPositionAsync(block.SessionId, request.SessionClimbId);
            block.SessionClimbId = request.SessionClimbId;
        }

        block.Text = request.Text!;
        await _db.SaveChangesAsync();

        return block.ToResponse(_storage);
    }

    public async Task DeleteBlockAsync(int userId, int blockId)
    {
        await _db.EnsureUserExistsAsync(userId);

        _db.Blocks.Remove(await FindBlockAsync(userId, blockId));
        await _db.SaveChangesAsync();
    }

    // A beta map or highpoint can be edited just as its session is being deleted. Then nothing was saved, so
    // start again from what is there now.
    private async Task RetryOnConflictAsync(Func<Task> delete)
    {
        try
        {
            await delete();
        }
        catch (DbUpdateException ex) when (ex is DbUpdateConcurrencyException || ex.IsUniqueViolation())
        {
            _db.ChangeTracker.Clear();
            await delete();
        }
    }

    // Call when a send is about to be taken back or deleted. A completed project with no
    // other send becomes active again.
    private async Task ReopenIfOnlySendAsync(SessionClimb sessionClimb)
    {
        var climb = sessionClimb.Climb;
        if (climb.ProjectStatus == ProjectStatus.Sent
            && !await _db.SessionClimbs.AnyAsync(
                sc => sc.ClimbId == climb.Id && sc.Id != sessionClimb.Id && sc.Sent))
        {
            climb.ProjectStatus = ProjectStatus.Active;
            climb.UpdatedAt = DateTime.UtcNow;
        }
    }

    private async Task<Session> FindSessionAsync(int userId, int sessionId) =>
        await _db.Sessions.FirstOrDefaultAsync(s => s.Id == sessionId && s.UserId == userId)
        ?? throw new NotFoundException("Session");

    private async Task<Session> FindWholeSessionAsync(int userId, int sessionId) =>
        await _db.Sessions
            .Include(s => s.Climbs).ThenInclude(sc => sc.Climb)
            .Include(s => s.Blocks)
            // Two lists in one query would return every climb once per block.
            .AsSplitQuery()
            .FirstOrDefaultAsync(s => s.Id == sessionId && s.UserId == userId)
        ?? throw new NotFoundException("Session");

    private async Task<Block> FindBlockAsync(int userId, int blockId) =>
        await _db.Blocks.FirstOrDefaultAsync(
            b => b.Id == blockId && _db.Sessions.Any(s => s.Id == b.SessionId && s.UserId == userId))
        ?? throw new NotFoundException("Note");

    // The block an upload already added to this session, or null if it hasn't added one. The
    // block may have been moved to another climb since, so only the session is compared.
    private async Task<Block?> FindUploadedBlockAsync(int userId, int sessionId, Guid uploadId)
    {
        var media = await _media.FindUploadAsync(userId, uploadId);
        if (media is null)
        {
            return null;
        }

        var block = await _db.Blocks.FirstOrDefaultAsync(b => b.MediaId == media.Id);
        if (media.ClimbId is not null
            || (block is not null && block.SessionId != sessionId)
            || await _db.BetaMapNodePhotos.AnyAsync(p => p.MediaId == media.Id)
            || await _db.HighPointPhotos.AnyAsync(p => p.MediaId == media.Id))
        {
            throw new UploadIdReusedException();
        }

        return block;
    }

    // Call after checking the session is the user's: a climb inside it is then theirs too.
    private async Task EnsureClimbIsInSessionAsync(int? sessionClimbId, int sessionId)
    {
        if (sessionClimbId is not null
            && !await _db.SessionClimbs.AnyAsync(sc => sc.Id == sessionClimbId && sc.SessionId == sessionId))
        {
            throw new NotFoundException("Session climb");
        }
    }

    private async Task<int> NextBlockPositionAsync(int sessionId, int? sessionClimbId)
    {
        var last = await _db.Blocks
            .Where(b => b.SessionId == sessionId && b.SessionClimbId == sessionClimbId)
            .MaxAsync(b => (int?)b.Position);
        return (last ?? -1) + 1;
    }

    private SessionResponse ToResponse(Session session)
    {
        var blocks = session.Blocks.ToLookup(b => b.SessionClimbId);
        return new SessionResponse
        {
            Id = session.Id,
            Date = session.Date,
            Title = session.Title,
            LocationId = session.LocationId,
            LocationName = session.Location?.Name,
            Rating = session.Rating,
            DurationMinutes = session.DurationMinutes,
            StartTime = session.StartTime,
            Temperature = session.Temperature,
            Humidity = session.Humidity,
            Friction = session.Friction,
            Blocks = blocks[null].ToResponses(_storage),
            Climbs = session.Climbs
                .OrderBy(sc => sc.Position).ThenBy(sc => sc.Id)
                .Select(sc => ToResponse(sc, blocks[sc.Id]))
                .ToList(),
        };
    }

    private SessionClimbResponse ToResponse(SessionClimb sessionClimb, IEnumerable<Block> blocks) => new()
    {
        Id = sessionClimb.Id,
        Climb = sessionClimb.Climb.ToResponse(),
        Attempts = sessionClimb.Attempts,
        Sent = sessionClimb.Sent,
        Blocks = blocks.ToResponses(_storage),
    };
}
