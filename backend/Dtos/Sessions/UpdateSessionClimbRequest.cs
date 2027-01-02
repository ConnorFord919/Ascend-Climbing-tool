using System.ComponentModel.DataAnnotations;
using Ascend.Api.Validation;

namespace Ascend.Api.Dtos.Sessions;

// Replaces how a climb went in one session. Nullable + [Required] so an omitted value
// is a 400, not a silent reset.
public class UpdateSessionClimbRequest
{
    [Required]
    [Range(0, ValidationRules.SessionClimbMaxAttempts)]
    public int? Attempts { get; set; }

    [Required]
    public bool? Sent { get; set; }
}
