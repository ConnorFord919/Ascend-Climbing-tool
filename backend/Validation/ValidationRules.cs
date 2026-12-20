namespace Ascend.Api.Validation;

// Limits used by request DTO attributes and the database schema. Constants because
// attribute arguments must be compile-time values. The frontend's copies in
// frontend/src/config.ts are kept in sync by hand.
public static class ValidationRules
{
    public const int UsernameMinLength = 3;
    public const int UsernameMaxLength = 32;

    public const int PasswordMinLength = 8;
    public const int PasswordMaxLength = 128;

    public const int EmailMaxLength = 254;

    public const double HeightMinCm = 50;
    public const double HeightMaxCm = 280;

    public const double WingspanMinCm = 50;
    public const double WingspanMaxCm = 300;

    // The upper bound is the current year (see ClimbingYearAttribute).
    public const int ClimbingSinceMinYear = 1900;
}
