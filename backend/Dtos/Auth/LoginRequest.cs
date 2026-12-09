namespace Ascend.Api.Dtos.Auth;

// Deliberately no DataAnnotations: these are credentials to be checked, not new
// data whose format is being validated. A malformed value simply fails login.
public class LoginRequest
{
    public string Username { get; set; } = string.Empty;

    public string Password { get; set; } = string.Empty;
}
