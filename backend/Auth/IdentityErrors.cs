using Ascend.Api.Data;
using Ascend.Api.Exceptions;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Ascend.Api.Auth;

public static class IdentityErrors
{
    /// <summary>Runs a UserManager call that saves a user, and turns its failures into exceptions.</summary>
    /// <exception cref="UsernameTakenException">Another user has the username.</exception>
    /// <exception cref="EmailTakenException">Another user has the email.</exception>
    public static async Task ThrowIfFailedAsync(Func<Task<IdentityResult>> save)
    {
        IdentityResult result;
        try
        {
            result = await save();
        }
        // Someone else took it between Identity's check and the save.
        catch (DbUpdateException ex) when (ex.IsUniqueViolation(AppDbContext.UsernameIndex))
        {
            throw new UsernameTakenException();
        }
        catch (DbUpdateException ex) when (ex.IsUniqueViolation(AppDbContext.EmailIndex))
        {
            throw new EmailTakenException();
        }

        if (result.Succeeded)
        {
            return;
        }

        var codes = result.Errors.Select(e => e.Code).ToList();
        if (codes.Contains(nameof(IdentityErrorDescriber.DuplicateUserName)))
        {
            throw new UsernameTakenException();
        }

        if (codes.Contains(nameof(IdentityErrorDescriber.DuplicateEmail)))
        {
            throw new EmailTakenException();
        }

        // Anything else should have been caught by the request's validation.
        throw new InvalidOperationException($"Could not save the user: {string.Join(", ", codes)}.");
    }
}
