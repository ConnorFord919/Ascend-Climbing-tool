using System.ComponentModel.DataAnnotations;
using Ascend.Api.Dtos.Climbs;

namespace Ascend.Api.Dtos.Sessions;

// Either an existing climb or a new one to create, never both.
public class AddSessionClimbRequest : IValidatableObject
{
    public int? ClimbId { get; set; }

    public CreateClimbRequest? NewClimb { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if ((ClimbId is null) == (NewClimb is null))
        {
            yield return new ValidationResult(
                "Give either an existing climb or a new one.", [nameof(ClimbId), nameof(NewClimb)]);
        }
    }
}
