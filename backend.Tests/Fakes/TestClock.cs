namespace Ascend.Api.Tests.Fakes;

// Starts at the real time and only moves when a test moves it.
public class TestClock : TimeProvider
{
    private DateTimeOffset _now = DateTimeOffset.UtcNow;

    public override DateTimeOffset GetUtcNow() => _now;

    public void Advance(TimeSpan by) => _now += by;
}
