using System.ComponentModel.DataAnnotations;
using Ascend.Api.Validation;

namespace Ascend.Api.Dtos.Sessions;

// Creates a text block, or replaces an existing one's text and place.
public class SaveBlockRequest
{
    // The climb in this session to tie the block to. Null means general notes.
    public int? SessionClimbId { get; set; }

    // An empty block is fine, but leaving the text out must not silently erase notes.
    [Required(AllowEmptyStrings = true)]
    [StringLength(ValidationRules.BlockTextMaxLength)]
    public string? Text { get; set; }
}
