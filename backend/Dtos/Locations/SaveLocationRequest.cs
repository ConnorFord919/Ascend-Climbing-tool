using System.ComponentModel.DataAnnotations;
using Ascend.Api.Validation;

namespace Ascend.Api.Dtos.Locations;

// Adds a location, or renames an existing one.
public class SaveLocationRequest
{
    private string _name = string.Empty;

    [Required]
    [StringLength(ValidationRules.LocationNameMaxLength)]
    public string Name
    {
        get => _name;
        // An explicit null in the JSON gets here despite the non-nullable type.
        set => _name = value?.Trim() ?? string.Empty;
    }
}
