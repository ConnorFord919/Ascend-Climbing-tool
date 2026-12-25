using System.ComponentModel.DataAnnotations;
using Ascend.Api.Models;
using Ascend.Api.Validation;

namespace Ascend.Api.Dtos.Sessions;

// Creates a session, or replaces an existing one's details. Blank text means "not set".
public class SaveSessionRequest : IValidatableObject
{
    private string? _title;

    [Required]
    public DateOnly? Date { get; set; }

    [StringLength(ValidationRules.SessionTitleMaxLength)]
    public string? Title
    {
        get => _title;
        set => _title = string.IsNullOrWhiteSpace(value) ? null : value.Trim();
    }

    // One of the user's own locations. Null means "no location".
    public int? LocationId { get; set; }

    // Null means unrated.
    [Range(ValidationRules.SessionRatingMin, ValidationRules.SessionRatingMax)]
    public int? Rating { get; set; }

    [Range(ValidationRules.SessionDurationMinMinutes, ValidationRules.SessionDurationMaxMinutes)]
    public int? DurationMinutes { get; set; }

    // The user's local time. Needs a duration too.
    public TimeOnly? StartTime { get; set; }

    // Conditions. Null means not set.
    public Temperature? Temperature { get; set; }

    public Humidity? Humidity { get; set; }

    public Friction? Friction { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (StartTime is not null && DurationMinutes is null)
        {
            yield return new ValidationResult("A start time needs a session length.", [nameof(StartTime)]);
        }
    }
}
