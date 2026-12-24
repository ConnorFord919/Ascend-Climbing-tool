namespace Ascend.Api.Dtos.Account;

public class IdentityResponse
{
    public int Id { get; set; }

    public string Username { get; set; } = string.Empty;

    // Only ever returned to the user themselves.
    public string Email { get; set; } = string.Empty;
}
