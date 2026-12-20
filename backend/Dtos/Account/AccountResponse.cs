namespace Ascend.Api.Dtos.Account;

public class AccountResponse
{
    public IdentityResponse Identity { get; set; } = new();

    public ProfileResponse Profile { get; set; } = new();

    public PreferencesResponse Preferences { get; set; } = new();
}
