using System.ComponentModel.DataAnnotations;

namespace Ascend.Api.Validation;

// Null is valid (the field is optional); combine with [Required] if it ever isn't.
public sealed class SportGradeAttribute() : ValidationAttribute("{0} is not a recognised sport grade.")
{
    public override bool IsValid(object? value) =>
        value is null || (value is string grade && GradeScales.Sport.Contains(grade));
}
