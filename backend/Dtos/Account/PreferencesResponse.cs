using Ascend.Api.Models;

namespace Ascend.Api.Dtos.Account;

public class PreferencesResponse
{
    public bool IsProfilePublic { get; set; }

    public SportGradeSystem SportGradeSystem { get; set; }

    public BoulderGradeSystem BoulderGradeSystem { get; set; }

    public bool ProjectsPrivateByDefault { get; set; }

    public UnitSystem UnitSystem { get; set; }
}
