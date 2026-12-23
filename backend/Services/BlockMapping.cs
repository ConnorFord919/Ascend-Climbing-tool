using Ascend.Api.Dtos.Sessions;
using Ascend.Api.Models;

namespace Ascend.Api.Services;

// Shared by SessionService and ClimbService, which both return notes.
internal static class BlockMapping
{
    // In the order the user arranged them.
    public static List<BlockResponse> ToResponses(this IEnumerable<Block> blocks, IMediaStorage storage) =>
        blocks.OrderBy(b => b.Position).ThenBy(b => b.Id).Select(b => b.ToResponse(storage)).ToList();

    public static BlockResponse ToResponse(this Block block, IMediaStorage storage) => new()
    {
        Id = block.Id,
        SessionClimbId = block.SessionClimbId,
        Type = block.Type,
        Text = block.Text,
        Photo = block.Media?.ToResponse(storage),
    };
}
