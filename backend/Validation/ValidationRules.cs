namespace Ascend.Api.Validation;

// Limits used by request DTO attributes and the database schema. Constants because
// attribute arguments must be compile-time values. The frontend's copies in
// frontend/src/config.ts are kept in sync by hand.
public static class ValidationRules
{
    public const int UsernameMinLength = 3;
    public const int UsernameMaxLength = 32;
    // No @, so a login containing one is always an email. The same set twice: Identity wants
    // the characters, the request DTOs a pattern.
    public const string UsernameCharacters = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._+-";
    public const string UsernamePattern = "[A-Za-z0-9._+-]+";
    public const string UsernamePatternMessage = "Usernames can only contain letters, digits and . _ + -";

    public const int PasswordMinLength = 8;
    public const int PasswordMaxLength = 128;

    public const int EmailMaxLength = 254;

    public const double HeightMinCm = 50;
    public const double HeightMaxCm = 280;

    public const double WingspanMinCm = 50;
    public const double WingspanMaxCm = 300;

    // The upper bound is the current year (see ClimbingYearAttribute).
    public const int ClimbingSinceMinYear = 1900;

    public const int LocationNameMaxLength = 100;

    public const int ClimbNameMaxLength = 100;

    public const int SessionTitleMaxLength = 100;
    public const int SessionRatingMin = 1;
    public const int SessionRatingMax = 5;
    public const int SessionDurationMinMinutes = 1;
    public const int SessionDurationMaxMinutes = 24 * 60;
    public const int SessionClimbMaxAttempts = 999;
    public const int HighPointNoteMaxLength = 2_000;
    public const int BlockTextMaxLength = 10_000;

    public const int BetaMapMaxNodes = 50;
    public const int BetaMapNodeTitleMaxLength = 100;
    public const int BetaMapNodeNotesMaxLength = 2_000;

    // How many photos fit in each place. To change one, change it here and in PHOTO_LIMITS in
    // frontend/src/config.ts; nothing else depends on the number. Lowering one leaves the photos
    // already there. Session notes have no limit.
    public const int ClimbMaxPhotos = 2;
    public const int BetaMapNodeMaxPhotos = 1;
    public const int HighPointMaxPhotos = 1;

    // What reaches the API. The browser shrinks photos first, so these are generous.
    public const int PhotoUploadMaxBytes = 5 * 1024 * 1024;
    // The whole request: the file plus the other form fields and multipart separators.
    public const int PhotoRequestMaxBytes = PhotoUploadMaxBytes + 64 * 1024;
    public const int PhotoMaxPixels = 16_000_000;
}
