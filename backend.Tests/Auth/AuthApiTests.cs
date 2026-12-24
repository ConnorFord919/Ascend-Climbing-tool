using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Ascend.Api.Auth;
using Ascend.Api.Dtos.Account;
using Ascend.Api.Models;
using Ascend.Api.Tests.Fakes;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using Microsoft.Net.Http.Headers;

namespace Ascend.Api.Tests.Auth;

// Signing up, in and out through the whole app: cookies, rate limits and CORS included.
public sealed class AuthApiTests : IDisposable
{
    private const string WrongPassword = "wrong-password";

    private readonly TestApp _app = new();

    public void Dispose() => _app.Dispose();

    private static async Task<HttpStatusCode> MeAsync(HttpClient browser) =>
        (await browser.GetAsync("/api/account/me")).StatusCode;

    // Logging out also clears Identity's other cookies, which the app doesn't use.
    private static SetCookieHeaderValue AuthCookie(HttpResponseMessage response) =>
        SetCookieHeaderValue.ParseList(response.Headers.GetValues("Set-Cookie").ToList())
            .Single(cookie => cookie.Name == "ascend.auth");

    // The error without its trace id, which differs for every request.
    private static async Task<string> ProblemAsync(HttpResponseMessage response)
    {
        var problem = (await response.Content.ReadFromJsonAsync<JsonObject>())!;
        problem.Remove("traceId");
        return problem.ToJsonString();
    }

    private async Task<HttpClient> LoggedInAsync(string login)
    {
        var browser = _app.CreateBrowser();
        (await TestApp.LogInAsync(browser, login)).EnsureSuccessStatusCode();
        return browser;
    }

    [Fact]
    public async Task Register_SignsIn_AndOnlyTheAccountShowsTheEmail()
    {
        var browser = _app.CreateBrowser();

        var response = await TestApp.RegisterAsync(browser, "alice", "alice@example.com");

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.DoesNotContain("example.com", await response.Content.ReadAsStringAsync());
        var account = await browser.GetFromJsonAsync<JsonObject>("/api/account/me");
        Assert.Equal("alice", (string?)account!["identity"]!["username"]);
        Assert.Equal("alice@example.com", (string?)account["identity"]!["email"]);
        using var db = _app.Db.CreateContext();
        Assert.False((await db.Users.SingleAsync()).EmailConfirmed);
    }

    [Theory]
    [InlineData("ALICE", "other@example.com", "Username is already taken.")]
    [InlineData("other", "ALICE@example.com", "Email is already in use.")]
    public async Task Register_TakenUsernameOrEmail_Returns409(string username, string email, string expected)
    {
        await _app.SignUpAsync("alice");

        var response = await TestApp.RegisterAsync(_app.CreateBrowser(), username, email);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Contains(expected, await ProblemAsync(response));
    }

    [Theory]
    [InlineData("ALICE")]
    [InlineData("Alice@Example.com")]
    public async Task Login_ByUsernameOrEmailInAnyCase_SignsIn(string login)
    {
        await _app.SignUpAsync("alice");
        var browser = _app.CreateBrowser();

        var response = await TestApp.LogInAsync(browser, login);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.DoesNotContain("example.com", await response.Content.ReadAsStringAsync());
        Assert.Equal(HttpStatusCode.OK, await MeAsync(browser));
    }

    [Fact]
    public async Task Login_UnknownUserWrongPasswordAndLockedAccount_FailIdentically()
    {
        await _app.SignUpAsync("alice");
        var browser = _app.CreateBrowser();

        var unknownUsername = await TestApp.LogInAsync(browser, "nobody");
        var unknownEmail = await TestApp.LogInAsync(browser, "nobody@example.com");
        var wrongPassword = await TestApp.LogInAsync(browser, "alice", WrongPassword);
        for (var failures = 1; failures < 5; failures++)
        {
            await TestApp.LogInAsync(browser, "alice", WrongPassword);
        }

        var locked = await TestApp.LogInAsync(browser, "alice");

        var expected = await ProblemAsync(wrongPassword);
        foreach (var response in new[] { wrongPassword, unknownUsername, unknownEmail, locked })
        {
            Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
            Assert.False(response.Headers.Contains("Set-Cookie"));
        }

        Assert.Equal(expected, await ProblemAsync(unknownUsername));
        Assert.Equal(expected, await ProblemAsync(unknownEmail));
        Assert.Equal(expected, await ProblemAsync(locked));
    }

    [Fact]
    public async Task Lockout_StartsAtTheFifthFailure_AndEndsAfterFiveMinutes()
    {
        await _app.SignUpAsync("alice");
        var browser = _app.CreateBrowser();
        for (var i = 0; i < 4; i++)
        {
            await TestApp.LogInAsync(browser, "alice", WrongPassword);
        }

        using var db = _app.Db.CreateContext();
        var user = await db.Users.SingleAsync();
        Assert.Null(user.LockoutEnd);

        await TestApp.LogInAsync(browser, "alice", WrongPassword);
        Assert.Equal(HttpStatusCode.Unauthorized, (await TestApp.LogInAsync(browser, "alice")).StatusCode);

        await db.Entry(user).ReloadAsync();
        Assert.InRange(user.LockoutEnd!.Value - DateTimeOffset.UtcNow, TimeSpan.FromMinutes(4), TimeSpan.FromMinutes(5));

        user.LockoutEnd = DateTimeOffset.UtcNow.AddSeconds(-1);
        await db.SaveChangesAsync();
        Assert.Equal(HttpStatusCode.OK, (await TestApp.LogInAsync(browser, "alice")).StatusCode);
    }

    // Records the hash each password is checked against.
    private sealed class RecordingHasher : PasswordHasher<User>
    {
        public List<string> Checked { get; } = [];

        public override PasswordVerificationResult VerifyHashedPassword(User user, string hash, string password)
        {
            Checked.Add(hash);
            return base.VerifyHashedPassword(user, hash, password);
        }
    }

    // Otherwise a faster answer would show that the user doesn't exist or is locked.
    [Fact]
    public async Task Login_AlwaysDoesOneEquallySlowPasswordCheck()
    {
        var hasher = new RecordingHasher();
        using var app = new TestApp(
            configureServices: services => services.AddSingleton<IPasswordHasher<User>>(hasher));
        await app.SignUpAsync("alice");
        await app.SignUpAsync("locked");
        using (var db = app.Db.CreateContext())
        {
            await db.Users.Where(u => u.UserName == "locked").ExecuteUpdateAsync(
                set => set.SetProperty(u => u.LockoutEnd, DateTimeOffset.UtcNow.AddMinutes(5)));
        }

        foreach (var login in new[] { "alice", "nobody", "nobody@example.com", "locked" })
        {
            await TestApp.LogInAsync(app.CreateBrowser(), login, WrongPassword);
        }

        // The start of a hash holds its algorithm, iteration count and salt size.
        var costs = hasher.Checked.Select(hash => Convert.ToHexString(Convert.FromBase64String(hash), 0, 13)).ToList();
        Assert.Equal(4, costs.Count);
        Assert.Single(costs.Distinct());
    }

    [Fact]
    public async Task Login_OutdatedHash_IsRehashedAndSaved()
    {
        var weakHasher = new PasswordHasher<User>(Options.Create(new PasswordHasherOptions { IterationCount = 10_000 }));
        var user = TestUser.Create("legacy");
        var oldHash = weakHasher.HashPassword(user, TestApp.Password);
        user.PasswordHash = oldHash;
        using (var db = _app.Db.CreateContext())
        {
            db.Users.Add(user);
            await db.SaveChangesAsync();
        }

        await LoggedInAsync("legacy");

        using (var db = _app.Db.CreateContext())
        {
            Assert.NotEqual(oldHash, (await db.Users.SingleAsync()).PasswordHash);
        }

        await LoggedInAsync("legacy"); // the new hash works
    }

    [Theory]
    [InlineData("/api/auth/login")]
    [InlineData("/api/auth/register")]
    public async Task RateLimit_EleventhAttemptFromOneAddress_Returns429(string path)
    {
        // Empty requests: they count too, and don't spend time hashing passwords.
        Task<HttpContext> AttemptFrom(string address) => _app.Server.SendAsync(context =>
        {
            context.Connection.RemoteIpAddress = IPAddress.Parse(address);
            context.Request.Method = "POST";
            context.Request.Scheme = "https";
            context.Request.Host = new HostString("localhost");
            context.Request.Path = path;
            context.Request.Headers.Origin = TestApp.FrontendOrigin;
            context.Request.ContentType = "application/json";
            context.Request.Body = new MemoryStream(Encoding.UTF8.GetBytes("{}"));
        });

        for (var i = 0; i < 10; i++)
        {
            Assert.NotEqual(StatusCodes.Status429TooManyRequests, (await AttemptFrom("203.0.113.1")).Response.StatusCode);
        }

        var refused = (await AttemptFrom("203.0.113.1")).Response;
        Assert.Equal(StatusCodes.Status429TooManyRequests, refused.StatusCode);
        Assert.True(int.Parse(refused.Headers.RetryAfter.ToString()) > 0);
        // Without this the browser would hide the error from the frontend.
        Assert.Equal(TestApp.FrontendOrigin, refused.Headers.AccessControlAllowOrigin.ToString());

        var other = (await AttemptFrom("203.0.113.2")).Response;
        Assert.NotEqual(StatusCodes.Status429TooManyRequests, other.StatusCode);
    }

    [Theory]
    [InlineData("Production", "https://localhost", true)]
    [InlineData("Development", "http://localhost", false)]
    public async Task Cookie_HasTheIntendedFlags(string environment, string address, bool isSecure)
    {
        using var app = new TestApp(environment);

        var response = await TestApp.RegisterAsync(app.CreateBrowser(address), "alice", "alice@example.com");

        var cookie = AuthCookie(response);
        Assert.True(cookie.HttpOnly);
        Assert.Equal(Microsoft.Net.Http.Headers.SameSiteMode.Lax, cookie.SameSite);
        Assert.Equal(isSecure, cookie.Secure);
        // An expiry is what makes it outlive the browser being closed.
        Assert.Equal(14, (cookie.Expires!.Value - DateTimeOffset.UtcNow).TotalDays, tolerance: 0.1);
    }

    // A new cookie arriving just after a logout would sign the user back in.
    [Fact]
    public async Task Cookie_IsNotSentAgainByOrdinaryRequests()
    {
        var browser = await _app.SignUpAsync("alice");
        // Past the 30 minutes after which Identity's own check would renew it, but before the
        // 7 days after which sliding expiry does.
        _app.Clock.Advance(TimeSpan.FromDays(1));

        var response = await browser.GetAsync("/api/account/me");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.False(response.Headers.Contains("Set-Cookie"));
    }

    [Fact]
    public async Task Cookie_LastsFourteenDaysFromTheLastVisit()
    {
        var browser = await _app.SignUpAsync("alice");

        _app.Clock.Advance(TimeSpan.FromDays(10));
        Assert.Equal(HttpStatusCode.OK, await MeAsync(browser));
        _app.Clock.Advance(TimeSpan.FromDays(10));
        Assert.Equal(HttpStatusCode.OK, await MeAsync(browser));

        _app.Clock.Advance(TimeSpan.FromDays(15));
        Assert.Equal(HttpStatusCode.Unauthorized, await MeAsync(browser));
    }

    [Fact]
    public async Task SignedOut_Returns401WithoutARedirect()
    {
        var response = await _app.CreateBrowser().GetAsync("/api/account/me");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Null(response.Headers.Location);
    }

    [Fact]
    public async Task Logout_EndsOnlyThisSession_AndCanBeRepeated()
    {
        var browser = await _app.SignUpAsync("alice");
        var otherDevice = await LoggedInAsync("alice");

        var response = await browser.PostAsync("/api/auth/logout", null);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.True(AuthCookie(response).Expires < DateTimeOffset.UtcNow); // tells the browser to delete it
        Assert.Equal(HttpStatusCode.Unauthorized, await MeAsync(browser));
        Assert.Equal(HttpStatusCode.NoContent, (await browser.PostAsync("/api/auth/logout", null)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, await MeAsync(otherDevice));
    }

    [Fact]
    public async Task LogoutEverywhere_EndsTheUsersOtherSessionsAtOnce()
    {
        var browser = await _app.SignUpAsync("alice");
        var otherDevice = await LoggedInAsync("alice");
        var otherUser = await _app.SignUpAsync("bob");

        var response = await browser.PostAsync("/api/account/logout-everywhere", null);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, await MeAsync(browser));

        var refused = await otherDevice.GetAsync("/api/account/me");
        Assert.Equal(HttpStatusCode.Unauthorized, refused.StatusCode);
        // Not even to delete the cookie: by then the browser may have a newer one.
        Assert.False(refused.Headers.Contains("Set-Cookie"));
        Assert.Equal(HttpStatusCode.OK, await MeAsync(otherUser));
    }

    [Fact]
    public async Task UpdateIdentity_KeepsTheUserSignedIn_AndTheNewDetailsLogIn()
    {
        var browser = await _app.SignUpAsync("alice");

        var response = await browser.PutAsJsonAsync(
            "/api/account/identity", new { username = "alicia", email = "new@example.com" });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(HttpStatusCode.OK, await MeAsync(browser));
        await LoggedInAsync("alicia");
        await LoggedInAsync("new@example.com");
    }

    [Theory]
    [InlineData("bob", "alice@example.com")]
    [InlineData("alice", "bob@example.com")]
    public async Task UpdateIdentity_TakenUsernameOrEmail_Returns409(string username, string email)
    {
        var browser = await _app.SignUpAsync("alice");
        await _app.SignUpAsync("bob");

        var response = await browser.PutAsJsonAsync("/api/account/identity", new { username, email });

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    [Theory]
    [InlineData(TestApp.FrontendOrigin, true)]
    [InlineData("http://localhost:5174", false)]
    public async Task Cors_AllowsCredentialsFromTheFrontendOnly(string origin, bool isAllowed)
    {
        var request = new HttpRequestMessage(HttpMethod.Options, "/api/auth/login");
        request.Headers.Add("Origin", origin);
        request.Headers.Add("Access-Control-Request-Method", "POST");
        request.Headers.Add("Access-Control-Request-Headers", "content-type");

        var response = await _app.CreateBrowser().SendAsync(request);

        if (isAllowed)
        {
            Assert.Equal(origin, Assert.Single(response.Headers.GetValues("Access-Control-Allow-Origin")));
            Assert.Equal("true", Assert.Single(response.Headers.GetValues("Access-Control-Allow-Credentials")));
        }
        else
        {
            Assert.DoesNotContain(response.Headers, header => header.Key.StartsWith("Access-Control-"));
        }
    }

    [Fact]
    public async Task AnotherUsersClimbAndSession_Return404()
    {
        var alice = await _app.SignUpAsync("alice");
        var bob = await _app.SignUpAsync("bob");
        var climb = await CreateAsync(alice, "/api/climbs", new
        {
            name = "The Slab",
            discipline = "boulder",
            gradeSystem = "vScale",
            gradeRaw = "V3",
            isProject = true,
        });
        var session = await CreateAsync(alice, "/api/sessions", new { date = "2026-12-23" });

        foreach (var path in new[] { $"/api/climbs/{climb}/timeline", $"/api/sessions/{session}" })
        {
            Assert.Equal(HttpStatusCode.OK, (await alice.GetAsync(path)).StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, (await bob.GetAsync(path)).StatusCode);
        }
    }

    private static async Task<int> CreateAsync(HttpClient browser, string path, object body)
    {
        var response = await browser.PostAsJsonAsync(path, body);
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetInt32();
    }
}
