using Microsoft.AspNetCore.Identity;

namespace Ascend.Api.Models;

// UserName, Email, PasswordHash and the rest of the login details come from IdentityUser.
public class User : IdentityUser<int>
{
    public UserProfile Profile { get; set; } = new();

    public UserPreferences Preferences { get; set; } = new();
}
