using System.Globalization;
using System.Net;
using System.Net.Sockets;
using System.Threading.RateLimiting;

namespace Ascend.Api.Auth;

// Limits on how often one IP address can try to log in or sign up. Counted in memory, so
// they start again when the app restarts.
public static class AuthRateLimits
{
    public const string Login = "login";
    public const string Register = "register";

    public const int LoginsPerMinute = 10;
    public const int RegistrationsPerHour = 10;

    // The part of an IPv6 address that identifies a network. One user controls all the rest.
    private const int Ipv6NetworkBytes = 8;

    public static void AddAuthRateLimits(this IServiceCollection services) =>
        services.AddRateLimiter(options =>
        {
            options.AddPolicy(Login, context => LimitByIp(context, LoginsPerMinute, TimeSpan.FromMinutes(1)));
            options.AddPolicy(Register, context => LimitByIp(context, RegistrationsPerHour, TimeSpan.FromHours(1)));
            options.OnRejected = async (context, _) =>
            {
                if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
                {
                    context.HttpContext.Response.Headers.RetryAfter =
                        Math.Ceiling(retryAfter.TotalSeconds).ToString(CultureInfo.InvariantCulture);
                }

                await Results
                    .Problem("Too many attempts. Please wait before trying again.",
                        statusCode: StatusCodes.Status429TooManyRequests)
                    .ExecuteAsync(context.HttpContext);
            };
        });

    private static RateLimitPartition<string> LimitByIp(HttpContext context, int limit, TimeSpan window) =>
        RateLimitPartition.GetFixedWindowLimiter(
            NetworkOf(context.Connection.RemoteIpAddress),
            _ => new FixedWindowRateLimiterOptions { PermitLimit = limit, Window = window });

    private static string NetworkOf(IPAddress? address)
    {
        if (address is null)
        {
            return "unknown";
        }

        if (address.IsIPv4MappedToIPv6)
        {
            address = address.MapToIPv4();
        }

        return address.AddressFamily == AddressFamily.InterNetworkV6
            ? Convert.ToHexString(address.GetAddressBytes(), 0, Ipv6NetworkBytes)
            : address.ToString();
    }
}
