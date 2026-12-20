using System.ComponentModel.DataAnnotations;
using Ascend.Api.Validation;

namespace Ascend.Api.Dtos.Auth;

public class RegisterRequest
{
    [Required]
    [StringLength(ValidationRules.UsernameMaxLength, MinimumLength = ValidationRules.UsernameMinLength)]
    public string Username { get; set; } = string.Empty;

    // Upper bound keeps a huge password from turning hashing into a cheap DoS.
    [Required]
    [StringLength(ValidationRules.PasswordMaxLength, MinimumLength = ValidationRules.PasswordMinLength)]
    public string Password { get; set; } = string.Empty;
}
