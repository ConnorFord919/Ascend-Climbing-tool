using System.ComponentModel.DataAnnotations;

namespace Ascend.Api.Validation;

// [Range] can't express "up to this year", because its bounds are compile-time constants.
public sealed class ClimbingYearAttribute() : ValidationAttribute("{0} must be between {1} and the current year.")
{
    // New Year reaches UTC+14 first, so use the latest year it is anywhere.
    private static int LatestYear => DateTime.UtcNow.AddHours(14).Year;

    public override bool IsValid(object? value) =>
        value is null
        || (value is int year && year >= ValidationRules.ClimbingSinceMinYear && year <= LatestYear);

    public override string FormatErrorMessage(string name) =>
        string.Format(ErrorMessageString, name, ValidationRules.ClimbingSinceMinYear);
}
