namespace Ascend.Api.Services;

// When photo links are signed and how long they last. A link counts from the start of a
// fixed 12-hour window rather than from now, so everyone asking within the window gets the
// same one, even after a restart, and browsers can cache the file.
internal static class MediaLinkWindow
{
    public const long LifetimeSeconds = 24 * 60 * 60;

    private const long WindowSeconds = 12 * 60 * 60;

    public static DateTimeOffset StartOf(DateTimeOffset now)
    {
        var seconds = now.ToUnixTimeSeconds();
        return DateTimeOffset.FromUnixTimeSeconds(seconds - (seconds % WindowSeconds));
    }
}
