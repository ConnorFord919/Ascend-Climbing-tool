using Ascend.Api.Data;
using Ascend.Api.Models;
using Ascend.Api.Validation;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;

namespace Ascend.Api.Auth;

// How accounts and the login cookie behave.
public static class AuthOptions
{
    public const int MaxFailedLogins = 5;
    public const int LockoutMinutes = 5;

    private static readonly TimeSpan CookieLifetime = TimeSpan.FromDays(14);

    public static void AddAppIdentity(this IServiceCollection services, IHostEnvironment environment)
    {
        services
            .AddIdentity<User, IdentityRole<int>>(options =>
            {
                options.User.RequireUniqueEmail = true;
                options.User.AllowedUserNameCharacters = ValidationRules.UsernameCharacters;

                // Length is the only rule. The upper limit is on RegisterRequest.
                options.Password.RequiredLength = ValidationRules.PasswordMinLength;
                options.Password.RequireDigit = false;
                options.Password.RequireLowercase = false;
                options.Password.RequireUppercase = false;
                options.Password.RequireNonAlphanumeric = false;

                options.Lockout.MaxFailedAccessAttempts = MaxFailedLogins;
                options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(LockoutMinutes);
            })
            .AddEntityFrameworkStores<AppDbContext>();

        services.ConfigureApplicationCookie(options =>
        {
            options.Cookie.Name = "ascend.auth";
            options.Cookie.HttpOnly = true;
            // Also the protection against forged requests from other sites, so a GET must
            // never change anything.
            options.Cookie.SameSite = SameSiteMode.Lax;
            // The dev server is plain HTTP.
            options.Cookie.SecurePolicy = environment.IsDevelopment()
                ? CookieSecurePolicy.SameAsRequest
                : CookieSecurePolicy.Always;
            options.ExpireTimeSpan = CookieLifetime;
            options.SlidingExpiration = true;

            options.Events.OnValidatePrincipal = CheckSecurityStampAsync;

            // This is an API: answer with a status, not a redirect to a login page.
            options.Events.OnRedirectToLogin = context => Answer(context, StatusCodes.Status401Unauthorized);
            options.Events.OnRedirectToAccessDenied = context => Answer(context, StatusCodes.Status403Forbidden);
        });
    }

    // Refuses a cookie from before the user logged out everywhere. Replaces Identity's own check,
    // which runs only now and then and sends a new cookie each time: if that arrived just after
    // a logout (from a slow photo upload, say), the user would be signed in again.
    private static async Task CheckSecurityStampAsync(CookieValidatePrincipalContext context)
    {
        var signInManager = context.HttpContext.RequestServices.GetRequiredService<SignInManager<User>>();
        if (await signInManager.ValidateSecurityStampAsync(context.Principal) is null)
        {
            // Only refused, not deleted: by now the browser may hold a newer cookie.
            context.RejectPrincipal();
        }
    }

    private static Task Answer(RedirectContext<CookieAuthenticationOptions> context, int statusCode)
    {
        context.Response.StatusCode = statusCode;
        return Task.CompletedTask;
    }
}
