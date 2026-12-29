using System.ComponentModel.DataAnnotations;

namespace Ascend.Api.Dtos.BetaMaps;

public class SaveBetaMapNodeRequest
{
    // Made up by the client for a new node, and never changed after that.
    [Required]
    public Guid? Id { get; set; }

    [Required]
    public int? PhotoId { get; set; }

    [Required]
    [Range(0.0, 1.0)]
    public double? X { get; set; }

    [Required]
    [Range(0.0, 1.0)]
    public double? Y { get; set; }
}
