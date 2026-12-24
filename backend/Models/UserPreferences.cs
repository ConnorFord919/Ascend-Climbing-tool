namespace Ascend.Api.Models;

// An EF Core owned type: stored as columns on AspNetUsers.
public class UserPreferences
{
    public bool IsProfilePublic { get; set; } = true;

    public SportGradeSystem SportGradeSystem { get; set; } = SportGradeSystem.French;

    public BoulderGradeSystem BoulderGradeSystem { get; set; } = BoulderGradeSystem.VScale;

    public bool ProjectsPrivateByDefault { get; set; }

    public UnitSystem UnitSystem { get; set; } = UnitSystem.Metric;
}
