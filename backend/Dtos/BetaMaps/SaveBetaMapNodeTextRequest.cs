using System.ComponentModel.DataAnnotations;
using Ascend.Api.Validation;

namespace Ascend.Api.Dtos.BetaMaps;

public class SaveBetaMapNodeTextRequest
{
    // The node's TextRevision this was based on.
    [Required]
    public int? TextRevision { get; set; }

    // Both can be empty, but leaving one out must not silently erase it.
    [Required(AllowEmptyStrings = true)]
    [StringLength(ValidationRules.BetaMapNodeTitleMaxLength)]
    public string? Title { get; set; }

    [Required(AllowEmptyStrings = true)]
    [StringLength(ValidationRules.BetaMapNodeNotesMaxLength)]
    public string? Notes { get; set; }
}
