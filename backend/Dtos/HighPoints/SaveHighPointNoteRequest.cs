using System.ComponentModel.DataAnnotations;
using Ascend.Api.Validation;

namespace Ascend.Api.Dtos.HighPoints;

public class SaveHighPointNoteRequest
{
    // The highpoint's TextRevision this was based on, 0 if there was none.
    [Required]
    public int? TextRevision { get; set; }

    // Can be empty, but leaving it out must not silently erase it.
    [Required(AllowEmptyStrings = true)]
    [StringLength(ValidationRules.HighPointNoteMaxLength)]
    public string? Note { get; set; }
}
