namespace Ascend.Api.Dtos.Account;

public class ProfileResponse
{
    public double? HeightCm { get; set; }

    public double? WingspanCm { get; set; }

    public string? HardestSportSend { get; set; }

    public string? HardestBoulderSend { get; set; }

    public bool ClimbsTrad { get; set; }

    public bool ClimbsSport { get; set; }

    public bool ClimbsBoulder { get; set; }

    public int? ClimbingSinceYear { get; set; }
}
