namespace Ascend.Api.Models;

public class User
{
    public int Id { get; set; }

    public string Username { get; set; } = string.Empty;

    public string PasswordHash { get; set; } = string.Empty;

    // Optional, set by the user in settings. Not verified and not unique.
    public string? Email { get; set; }

    public UserProfile Profile { get; set; } = new();

    public UserPreferences Preferences { get; set; } = new();
}
