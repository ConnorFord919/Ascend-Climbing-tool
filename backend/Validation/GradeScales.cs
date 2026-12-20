namespace Ascend.Api.Validation;

// The one scale each kind of send is stored in: YDS for sport, Font for boulder.
// They are the finer scales, so every French/Ewbank/V grade maps onto one.
// Converting to the user's preferred system happens in frontend/src/utils/grades.ts,
// whose tables must list the same canonical grades.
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
}
