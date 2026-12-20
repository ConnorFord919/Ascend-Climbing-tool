namespace Ascend.Api.Dtos.Account;

public class IdentityResponse
{
    public int Id { get; set; }

    public string Username { get; set; } = string.Empty;

    public string? Email { get; set; }
}
