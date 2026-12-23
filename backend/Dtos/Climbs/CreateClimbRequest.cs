using System.ComponentModel.DataAnnotations;
using Ascend.Api.Models;
using Ascend.Api.Validation;

namespace Ascend.Api.Dtos.Climbs;

// Nullable + [Required] so an omitted enum or bool is a 400, not a silent default.
// [EnumDataType] because the JSON converter combines a list of names ("yds, ewbank").
public class CreateClimbRequest : IValidatableObject
{
    private string _name = string.Empty;

    [Required]
    [StringLength(ValidationRules.ClimbNameMaxLength)]
    public string Name
    {
        get => _name;
        // An explicit null in the JSON gets here despite the non-nullable type.
        set => _name = value?.Trim() ?? string.Empty;
    }

    [Required]
    [EnumDataType(typeof(Discipline))]
    public Discipline? Discipline { get; set; }

    [Required]
    [EnumDataType(typeof(GradeSystem))]
    public GradeSystem? GradeSystem { get; set; }

    [Required]
    public string GradeRaw { get; set; } = string.Empty;

    // One of the user's own locations. Null means "no location".
    public int? LocationId { get; set; }

    [Required]
    public bool? IsProject { get; set; }

    // Rules spanning several fields. Only runs once every attribute above has passed.
    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (!GradeScales.IsUsedFor(GradeSystem!.Value, Discipline!.Value))
        {
            yield return new ValidationResult(
                "The grade system doesn't match the discipline.", [nameof(GradeSystem)]);
        }
        else if (!GradeScales.For(GradeSystem.Value).Contains(GradeRaw))
        {
            yield return new ValidationResult(
                "The grade is not recognised in its grade system.", [nameof(GradeRaw)]);
        }
    }
}
