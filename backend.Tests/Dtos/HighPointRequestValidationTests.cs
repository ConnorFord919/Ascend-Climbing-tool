using System.ComponentModel.DataAnnotations;
using Ascend.Api.Dtos.HighPoints;
using Ascend.Api.Validation;

namespace Ascend.Api.Tests.Dtos;

public class HighPointRequestValidationTests
{
    private static bool IsValid(object request) =>
        Validator.TryValidateObject(request, new ValidationContext(request), null, validateAllProperties: true);

    [Fact]
    public void Note_CanBeEmptyButNotLeftOutOrTooLong()
    {
        static SaveHighPointNoteRequest Note(string? note, int? textRevision = 0) =>
            new() { TextRevision = textRevision, Note = note };

        Assert.True(IsValid(Note("")));
        Assert.True(IsValid(Note(new string('a', ValidationRules.HighPointNoteMaxLength))));
        Assert.False(IsValid(Note(new string('a', ValidationRules.HighPointNoteMaxLength + 1))));
        Assert.False(IsValid(Note(null)));
        Assert.False(IsValid(Note("", textRevision: null)));
    }

    [Fact]
    public void Mark_NeedsOnlyTheTextRevisionAndPhotos()
    {
        Assert.True(IsValid(new MarkHighPointRequest { TextRevision = 0, CurrentPhotoIds = [] }));
        Assert.False(IsValid(new MarkHighPointRequest { NodeId = Guid.NewGuid(), CurrentPhotoIds = [] }));
        Assert.False(IsValid(new MarkHighPointRequest { NodeId = Guid.NewGuid(), TextRevision = 0 }));
    }
}
