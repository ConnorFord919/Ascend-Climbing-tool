using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Ascend.Api.Tests.Fakes;

namespace Ascend.Api.Tests.Json;

// Through the whole app, because the converter only matters if the API uses it.
public sealed class MinuteTimeConverterTests : IDisposable
{
    private readonly TestApp _app = new();

    public void Dispose() => _app.Dispose();

    private static Task<HttpResponseMessage> CreateSessionAsync(HttpClient browser, string? startTime) =>
        browser.PostAsJsonAsync("/api/sessions", new { date = "2026-12-23", durationMinutes = 90, startTime });

    [Fact]
    public async Task StartTime_IsHoursAndMinutesBothWays()
    {
        var browser = await _app.SignUpAsync("alice");

        var timed = await CreateSessionAsync(browser, "09:05");
        var untimed = await CreateSessionAsync(browser, null);

        timed.EnsureSuccessStatusCode();
        untimed.EnsureSuccessStatusCode();
        Assert.Equal("09:05", (string?)(await timed.Content.ReadFromJsonAsync<JsonObject>())!["startTime"]);
        Assert.Null((await untimed.Content.ReadFromJsonAsync<JsonObject>())!["startTime"]);
    }

    [Fact]
    public async Task StartTime_InAnotherForm_Returns400()
    {
        var browser = await _app.SignUpAsync("alice");

        foreach (var startTime in new[] { "09:05:30", "24:00", "9:05", "" })
        {
            var response = await CreateSessionAsync(browser, startTime);
            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        }
    }
}
