namespace Ascend.Api.Models;

// Optional climbing details. An EF Core owned type: stored as columns on AspNetUsers.
public class UserProfile
{
    // Always metric; the frontend converts for display.
    public double? HeightCm { get; set; }

    // Ape index (wingspan minus height) is derived from these two, so it is never stored.
    public double? WingspanCm { get; set; }

    // Always in the canonical scale (see GradeScales), whatever the user's grade preference.
    public string? HardestSportSend { get; set; }

    public string? HardestBoulderSend { get; set; }

    public bool ClimbsTrad { get; set; }

    public bool ClimbsSport { get; set; }

    public bool ClimbsBoulder { get; set; }

    public int? ClimbingSinceYear { get; set; }
}
