using System.ComponentModel.DataAnnotations;

namespace Ascend.Api.Validation;

// Null is valid (the field is optional); combine with [Required] if it ever isn't.
public sealed class BoulderGradeAttribute() : ValidationAttribute("{0} is not a recognised boulder grade.")
{
    public override bool IsValid(object? value) =>
        value is null || (value is string grade && GradeScales.Boulder.Contains(grade));
}
