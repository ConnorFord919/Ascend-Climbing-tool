using System.ComponentModel.DataAnnotations;
using Ascend.Api.Models;

namespace Ascend.Api.Dtos.Account;

// Nullable + [Required] so an omitted field is a 400. With plain bools, leaving out
// isProfilePublic would silently save it as false.
// [EnumDataType] because the JSON converter combines a list of names, so "yds, ewbank"
// would otherwise be saved as an undefined value.
public class UpdatePreferencesRequest
{
    [Required]
    public bool? IsProfilePublic { get; set; }

    [Required]
    [EnumDataType(typeof(SportGradeSystem))]
    public SportGradeSystem? SportGradeSystem { get; set; }

    [Required]
    [EnumDataType(typeof(BoulderGradeSystem))]
    public BoulderGradeSystem? BoulderGradeSystem { get; set; }

    [Required]
    public bool? ProjectsPrivateByDefault { get; set; }

    [Required]
    [EnumDataType(typeof(UnitSystem))]
    public UnitSystem? UnitSystem { get; set; }
}
