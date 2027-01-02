using Ascend.Api.Data;
using Ascend.Api.Dtos.Photos;
using Ascend.Api.Exceptions;
using Ascend.Api.Models;
using Ascend.Api.Validation;
using Microsoft.EntityFrameworkCore;

namespace Ascend.Api.Services;

public class MediaService : IMediaService
{
    // Far longer than any upload takes.
    private static readonly TimeSpan UnusedGracePeriod = TimeSpan.FromHours(24);

    private readonly AppDbContext _db;
    private readonly IPhotoProcessor _processor;
    private readonly IMediaStorage _storage;
    private readonly ILogger<MediaService> _logger;

    public MediaService(
        AppDbContext db, IPhotoProcessor processor, IMediaStorage storage, ILogger<MediaService> logger)
    {
        _db = db;
        _processor = processor;
        _storage = storage;
        _logger = logger;
    }

    public Task<Media?> FindUploadAsync(int userId, Guid uploadId) =>
        _db.Media.FirstOrDefaultAsync(m => m.UserId == userId && m.UploadId == uploadId);

    public async Task<Media> SavePhotoAsync(int userId, UploadPhotoRequest request)
    {
        var photo = await _processor.ProcessAsync(await ReadAsync(request.File!));

        // The row goes in before the files, so if anything fails from here on, cleanup
        // still knows about them.
        var media = await FindOrAddAsync(userId, request.UploadId!.Value, photo);
        await Task.WhenAll(
            _storage.SaveAsync(media.StorageKey, photo.Display),
            _storage.SaveAsync(media.ThumbnailKey, photo.Thumbnail));

        return media;
    }

    public async Task DeleteUnusedAsync(CancellationToken cancellationToken)
    {
        var cutoff = DateTime.UtcNow - UnusedGracePeriod;
        var unusedMedia = _db.Media
            .AsNoTracking()
            .Where(m => m.CreatedAt < cutoff
                && m.ClimbId == null
                && !_db.Blocks.Any(b => b.MediaId == m.Id)
                // Any version of a beta map, not just the current one.
                && !_db.BetaMapNodes.Any(n => n.MediaId == m.Id)
                && !_db.BetaMapNodePhotos.Any(p => p.MediaId == m.Id)
                // The highpoint of any session.
                && !_db.HighPointPhotos.Any(p => p.MediaId == m.Id));

        foreach (var media in await unusedMedia.OrderBy(m => m.Id).ToListAsync(cancellationToken))
        {
            cancellationToken.ThrowIfCancellationRequested();
            try
            {
                // Look again: a very late retry may have attached it since the list was read.
                if (!await unusedMedia.AnyAsync(m => m.Id == media.Id, cancellationToken))
                {
                    continue;
                }

                // The row last: without it, nothing would remember the files.
                await _storage.DeleteAsync(media.StorageKey);
                await _storage.DeleteAsync(media.ThumbnailKey);
                await unusedMedia.Where(m => m.Id == media.Id).ExecuteDeleteAsync(cancellationToken);
            }
            // Not "is not OperationCanceledException": a storage request that times out throws that too.
            catch (Exception ex) when (!cancellationToken.IsCancellationRequested)
            {
                _logger.LogError(ex, "Could not delete unused media {MediaId}; will retry on the next run.", media.Id);
            }
        }
    }

    private static async Task<byte[]> ReadAsync(IFormFile file)
    {
        if (file.Length > ValidationRules.PhotoUploadMaxBytes)
        {
            throw new InvalidPhotoException("The photo is too big.");
        }

        using var content = new MemoryStream((int)file.Length);
        await file.CopyToAsync(content);
        return content.ToArray();
    }

    private async Task<Media> FindOrAddAsync(int userId, Guid uploadId, ProcessedPhoto photo)
    {
        if (await FindUploadAsync(userId, uploadId) is { } existing)
        {
            return existing;
        }

        var name = Guid.NewGuid().ToString("N");
        var media = new Media
        {
            UserId = userId,
            UploadId = uploadId,
            StorageKey = $"users/{userId}/{name}.webp",
            ThumbnailKey = $"users/{userId}/{name}-thumb.webp",
            Width = photo.Width,
            Height = photo.Height,
            Bytes = photo.Display.Length + photo.Thumbnail.Length,
            CreatedAt = DateTime.UtcNow,
        };
        _db.Media.Add(media);
        try
        {
            await _db.SaveChangesAsync();
            return media;
        }
        catch (DbUpdateException ex) when (ex.IsUniqueViolation())
        {
            // A retry of the same upload got there between the check above and this insert.
            _db.Entry(media).State = EntityState.Detached;
            return await FindUploadAsync(userId, uploadId) ?? throw new NotFoundException("Photo");
        }
    }
}
