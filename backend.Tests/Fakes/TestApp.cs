using System.Net.Http.Json;
using Ascend.Api.Data;
using Ascend.Api.Services;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace Ascend.Api.Tests.Fakes;

// The whole app in memory, over a TestDb. Use a new one for each test, because the rate
// limits count per app.
public sealed class TestApp : WebApplicationFactory<Program>
{
    public const string Password = "password123";
    public const string FrontendOrigin = "http://localhost:5173";

    private readonly string _environment;
    private readonly Action<IServiceCollection> _configureServices;

    public TestApp(string? environment = null, Action<IServiceCollection>? configureServices = null)
    {
        _environment = environment ?? Environments.Production;
        _configureServices = configureServices ?? (_ => { });
    }

    public TestDb Db { get; } = new();

    // The clock for the login cookie. Lockouts use the real time.
    public TestClock Clock { get; } = new();

    // A browser of its own, with its own cookies. HTTPS, or it wouldn't send a Secure cookie.
    public HttpClient CreateBrowser(string address = "https://localhost") =>
        CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri(address),
            AllowAutoRedirect = false,
        });

    // A new user's browser, signed in by signing up.
    public async Task<HttpClient> SignUpAsync(string username)
    {
        var browser = CreateBrowser();
        var response = await RegisterAsync(browser, username, TestUser.EmailOf(username));
        response.EnsureSuccessStatusCode();
        return browser;
    }

    public static Task<HttpResponseMessage> RegisterAsync(HttpClient browser, string username, string email) =>
        browser.PostAsJsonAsync("/api/auth/register", new { username, email, password = Password });

    public static Task<HttpResponseMessage> LogInAsync(HttpClient browser, string login, string password = Password) =>
        browser.PostAsJsonAsync("/api/auth/login", new { login, password });

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        // Development also loads the developer's own secrets, which point at the real database
        // and photos. These settings override them, and CreateHost checks that they did.
        builder.UseEnvironment(_environment);
        builder.UseSetting("ConnectionStrings:DefaultConnection", Db.ConnectionString);
        builder.UseSetting("Media:Provider", "Local");
        builder.UseSetting("Media:Local:SigningKey", new string('k', 64));
        builder.UseSetting("Cors:AllowedOrigins:0", FrontendOrigin);

        builder.ConfigureTestServices(services =>
        {
            // Deletes photos in the background.
            services.Remove(services.Single(s => s.ImplementationType == typeof(MediaCleanupService)));

            services.AddSingleton<TimeProvider>(Clock);
            // Keeps the cookie's encryption keys off this machine's disk.
            services.AddDataProtection().UseEphemeralDataProtectionProvider();
            _configureServices(services);
        });
    }

    protected override IHost CreateHost(IHostBuilder builder)
    {
        var host = base.CreateHost(builder);

        using var scope = host.Services.CreateScope();
        var connectionString = scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.GetConnectionString();
        if (connectionString != Db.ConnectionString
            || scope.ServiceProvider.GetRequiredService<IMediaStorage>() is not LocalMediaStorage)
        {
            host.Dispose();
            // Doesn't show the connection string, because it could hold a real password.
            throw new InvalidOperationException("The app under test isn't using the test database and local photos.");
        }

        return host;
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (disposing)
        {
            Db.Dispose();
        }
    }
}
