using System.ComponentModel.DataAnnotations;
using Ascend.Api.Validation;

namespace Ascend.Api.Dtos.Account;

// Replaces the whole profile: a null or omitted field is cleared.
public class UpdateProfileRequest
{
    [Range(ValidationRules.HeightMinCm, ValidationRules.HeightMaxCm)]
    public double? HeightCm { get; set; }

    [Range(ValidationRules.WingspanMinCm, ValidationRules.WingspanMaxCm)]
    public double? WingspanCm { get; set; }

    [SportGrade]
    public string? HardestSportSend { get; set; }

    [BoulderGrade]
    public string? HardestBoulderSend { get; set; }

    public bool ClimbsTrad { get; set; }

    public bool ClimbsSport { get; set; }

    public bool ClimbsBoulder { get; set; }

    [ClimbingYear]
    public int? ClimbingSinceYear { get; set; }
}
