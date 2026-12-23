using Ascend.Api.Models;

namespace Ascend.Api.Validation;

// Every grade scale the app knows. The lists must match the tables in
// frontend/src/utils/grades.ts.
//
// Sport (YDS) and Boulder (Font) are the canonical scales that profile sends are stored in.
// They are the finer scales, so every French/Ewbank/V grade maps onto one.
// The frontend converts them to the user's preferred system. Climbs are different: they
// keep the grade as entered, in any of these scales.
public static class GradeScales
{
    public static readonly IReadOnlySet<string> Sport = new HashSet<string>
    {
        "5.4", "5.5", "5.6", "5.7", "5.8", "5.9",
        "5.10a", "5.10b", "5.10c", "5.10d",
        "5.11a", "5.11b", "5.11c", "5.11d",
        "5.12a", "5.12b", "5.12c", "5.12d",
        "5.13a", "5.13b", "5.13c", "5.13d",
        "5.14a", "5.14b", "5.14c", "5.14d",
        "5.15a", "5.15b", "5.15c", "5.15d",
    };

    public static readonly IReadOnlySet<string> Boulder = new HashSet<string>
    {
        "3", "4", "5", "5+",
        "6A", "6A+", "6B", "6B+", "6C", "6C+",
        "7A", "7A+", "7B", "7B+", "7C", "7C+",
        "8A", "8A+", "8B", "8B+", "8C", "8C+",
        "9A",
    };

    private static readonly IReadOnlySet<string> French = new HashSet<string>
    {
        "4a", "4b", "4c", "5a", "5b", "5c", "6a", "6a+", "6b", "6b+",
        "6c", "6c+", "7a", "7a+", "7b", "7b+", "7c", "7c+", "8a", "8a+",
        "8b", "8b+", "8c", "8c+", "9a", "9a+", "9b", "9b+", "9c",
    };

    private static readonly IReadOnlySet<string> Ewbank = new HashSet<string>
    {
        "12", "13", "14", "15", "16", "17", "18", "19", "20", "21",
        "22", "23", "24", "25", "26", "27", "28", "29", "30", "31",
        "32", "33", "34", "35", "36", "37", "38", "39",
    };

    private static readonly IReadOnlySet<string> VScale = new HashSet<string>
    {
        "VB", "V0", "V1", "V2", "V3", "V4", "V5", "V6", "V7", "V8",
        "V9", "V10", "V11", "V12", "V13", "V14", "V15", "V16", "V17",
    };

    public static IReadOnlySet<string> For(GradeSystem system) => system switch
    {
        GradeSystem.VScale => VScale,
        GradeSystem.Font => Boulder,
        GradeSystem.French => French,
        GradeSystem.Yds => Sport,
        GradeSystem.Ewbank => Ewbank,
        _ => throw new ArgumentOutOfRangeException(nameof(system), system, null),
    };

    public static bool IsUsedFor(GradeSystem system, Discipline discipline) =>
        (system is GradeSystem.VScale or GradeSystem.Font) == (discipline == Discipline.Boulder);
}
