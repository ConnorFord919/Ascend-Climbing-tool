namespace Ascend.Api.Models;

// Every scale a climb can be graded in. Stored by name in the database, so members
// must not be renamed. The names match those in BoulderGradeSystem and SportGradeSystem.
public enum GradeSystem
{
    VScale,
    Font,
    French,
    Yds,
    Ewbank,
}
