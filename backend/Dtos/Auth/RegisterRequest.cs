using System.ComponentModel.DataAnnotations;

namespace Ascend.Api.Dtos.Auth;

public class RegisterRequest
{
    [Required]
    [StringLength(32, MinimumLength = 3)]
    public string Username { get; set; } = string.Empty;

    // Upper bound keeps a huge password from turning hashing into a cheap DoS.
    [Required]
    [StringLength(128, MinimumLength = 8)]
    public string Password { get; set; } = string.Empty;
}
