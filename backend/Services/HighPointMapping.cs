using Ascend.Api.Dtos.HighPoints;
using Ascend.Api.Dtos.Photos;
using Ascend.Api.Models;

namespace Ascend.Api.Services;

// Shared by HighPointService, BetaMapService and ClimbService, which all return highpoints.
internal static class HighPointMapping
{
    // Takes the nodes of the map it is shown with.
    public static HighPointResponse ToResponse(
        this HighPoint highPoint, IEnumerable<BetaMapNode> nodes, IMediaStorage storage) => new()
    {
        NodeId = nodes.Any(n => n.NodeId == highPoint.NodeId) ? highPoint.NodeId : null,
        Note = highPoint.Note,
        TextRevision = highPoint.TextRevision,
        Photos = highPoint.Photos.ToResponses(storage),
    };

    // Oldest first.
    public static List<PhotoResponse> ToResponses(
        this IEnumerable<HighPointPhoto> photos, IMediaStorage storage) =>
        photos.OrderBy(p => p.MediaId).Select(p => p.Media.ToResponse(storage)).ToList();
}
