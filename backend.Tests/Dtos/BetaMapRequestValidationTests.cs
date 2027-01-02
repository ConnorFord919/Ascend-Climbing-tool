using System.ComponentModel.DataAnnotations;
using Ascend.Api.Dtos.BetaMaps;
using Ascend.Api.Validation;

namespace Ascend.Api.Tests.Dtos;

public class BetaMapRequestValidationTests
{
    private static bool IsValid(object request) =>
        Validator.TryValidateObject(request, new ValidationContext(request), null, validateAllProperties: true);

    private static SaveBetaMapNodeRequest Node(double x = 0.5) =>
        new() { Id = Guid.NewGuid(), PhotoId = 1, X = x, Y = 0.5 };

    private static SaveBetaMapRequest Drawing(IEnumerable<SaveBetaMapNodeRequest> nodes) =>
        new() { Revision = 0, Nodes = [.. nodes] };

    [Fact]
    public void Drawing_LimitsTheNodesAndNeedsDifferentIds()
    {
        var nodes = Enumerable.Range(0, ValidationRules.BetaMapMaxNodes).Select(_ => Node()).ToList();
        Assert.True(IsValid(Drawing([])));
        Assert.True(IsValid(Drawing(nodes)));
        Assert.False(IsValid(Drawing([.. nodes, Node()])));
        Assert.False(IsValid(Drawing([nodes[0], nodes[0]])));
        Assert.False(IsValid(Drawing([null!])));
    }

    [Theory]
    [InlineData(0, true)]
    [InlineData(1, true)]
    [InlineData(-0.01, false)]
    [InlineData(1.01, false)]
    public void Node_MustBeOnThePhoto(double x, bool isValid) => Assert.Equal(isValid, IsValid(Node(x)));

    [Fact]
    public void Text_CanBeEmptyButNotLeftOutOrTooLong()
    {
        static SaveBetaMapNodeTextRequest Text(string? title, string? notes) =>
            new() { TextRevision = 0, Title = title, Notes = notes };

        Assert.True(IsValid(Text("", "")));
        Assert.False(IsValid(Text(null, "")));
        Assert.False(IsValid(Text("", null)));
        Assert.False(IsValid(Text(new string('a', ValidationRules.BetaMapNodeTitleMaxLength + 1), "")));
        Assert.False(IsValid(Text("", new string('a', ValidationRules.BetaMapNodeNotesMaxLength + 1))));
    }
}
