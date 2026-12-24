using System.Text.Json;
using Ascend.Api.Json;

namespace Ascend.Api.Tests.Json;

public class NoNullCharactersConverterTests
{
    private static readonly JsonSerializerOptions Options = new() { Converters = { new NoNullCharactersConverter() } };

    private sealed record Note(string? Text);

    [Fact]
    public void Read_NullCharacter_IsRefused()
    {
        Assert.Throws<JsonException>(() =>
            JsonSerializer.Deserialize<Note>("""{ "Text": "before\u0000after" }""", Options));
    }

    [Theory]
    [InlineData("École \"7a\"\nline two")]
    [InlineData("")]
    [InlineData(null)]
    public void OrdinaryTextAndNull_AreUnchanged(string? text)
    {
        var json = JsonSerializer.Serialize(new Note(text), Options);

        Assert.Equal(text, JsonSerializer.Deserialize<Note>(json, Options)!.Text);
    }
}
