using System.ComponentModel.DataAnnotations;
using Ascend.Api.Validation;

namespace Ascend.Api.Dtos.BetaMaps;

// Replaces the drawing. Nodes that are left out are deleted; the others keep their title and notes.
public class SaveBetaMapRequest : IValidatableObject
{
    // The Revision this was based on, 0 if there was no map.
    [Required]
    public int? Revision { get; set; }

    // In order, across all the photos.
    [Required]
    [MaxLength(ValidationRules.BetaMapMaxNodes)]
    public List<SaveBetaMapNodeRequest>? Nodes { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (Nodes!.Any(node => node is null))
        {
            yield return new ValidationResult("A node can't be null.", [nameof(Nodes)]);
        }
        else if (Nodes!.DistinctBy(node => node.Id).Count() != Nodes!.Count)
        {
            yield return new ValidationResult("Two nodes can't have the same id.", [nameof(Nodes)]);
        }
    }
}
