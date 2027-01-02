using Ascend.Api.Models;
using Ascend.Api.Validation;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace Ascend.Api.Data;

public class AppDbContext : IdentityDbContext<User, IdentityRole<int>, int>
{
    // Identity's own names for its unique indexes.
    public const string UsernameIndex = "UserNameIndex";
    public const string EmailIndex = "EmailIndex";

    // Ignores case but not accents. An ICU collation, created by the migration.
    private const string CaseInsensitiveCollation = "case_insensitive";

    public AppDbContext(DbContextOptions<AppDbContext> options)
        : base(options)
    {
    }

    public DbSet<Location> Locations => Set<Location>();

    public DbSet<Climb> Climbs => Set<Climb>();

    public DbSet<Session> Sessions => Set<Session>();

    public DbSet<SessionClimb> SessionClimbs => Set<SessionClimb>();

    public DbSet<Block> Blocks => Set<Block>();

    public DbSet<Media> Media => Set<Media>();

    public DbSet<BetaMapVersion> BetaMapVersions => Set<BetaMapVersion>();

    public DbSet<BetaMapNode> BetaMapNodes => Set<BetaMapNode>();

    public DbSet<BetaMapNodePhoto> BetaMapNodePhotos => Set<BetaMapNodePhoto>();

    public DbSet<HighPoint> HighPoints => Set<HighPoint>();

    public DbSet<HighPointPhoto> HighPointPhotos => Set<HighPointPhoto>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // Identity's tables, with their standard names (AspNetUsers and so on).
        base.OnModelCreating(modelBuilder);

        modelBuilder.HasCollation(
            CaseInsensitiveCollation, locale: "und-u-ks-level2", provider: "icu", deterministic: false);

        modelBuilder.Entity<User>(user =>
        {
            user.Property(u => u.UserName).HasMaxLength(ValidationRules.UsernameMaxLength).IsRequired();
            user.Property(u => u.NormalizedUserName).IsRequired();
            user.Property(u => u.Email).HasMaxLength(ValidationRules.EmailMaxLength).IsRequired();
            user.Property(u => u.NormalizedEmail).IsRequired();

            // The database is the final authority on uniqueness: these catch two simultaneous
            // sign-ups that both pass Identity's own check. Normalized means upper case, so they
            // ignore case. Identity already makes the username index unique, but not the email one.
            user.HasIndex(u => u.NormalizedUserName).HasDatabaseName(UsernameIndex).IsUnique();
            user.HasIndex(u => u.NormalizedEmail).HasDatabaseName(EmailIndex).IsUnique();

            // Owned types: extra columns on AspNetUsers, always loaded with the user. Marked
            // required so a user whose profile columns are all null still gets a Profile.
            user.OwnsOne(u => u.Profile);
            user.Navigation(u => u.Profile).IsRequired();

            // The database defaults fill in these columns for users created before
            // they existed. Keep them matching the initializers in UserPreferences.
            user.OwnsOne(u => u.Preferences, preferences =>
            {
                preferences.Property(p => p.IsProfilePublic).HasDefaultValue(true);
                preferences.Property(p => p.SportGradeSystem)
                    .HasConversion<string>().HasDefaultValue(SportGradeSystem.French);
                preferences.Property(p => p.BoulderGradeSystem)
                    .HasConversion<string>().HasDefaultValue(BoulderGradeSystem.VScale);
                preferences.Property(p => p.UnitSystem)
                    .HasConversion<string>().HasDefaultValue(UnitSystem.Metric);
            });
            user.Navigation(u => u.Preferences).IsRequired();
        });

        modelBuilder.Entity<Location>(location =>
        {
            // Ignores case, so "castle hill" and "Castle Hill" are the same location, both in
            // lookups and in the unique index.
            location.Property(l => l.Name)
                .HasMaxLength(ValidationRules.LocationNameMaxLength)
                .UseCollation(CaseInsensitiveCollation);

            location.HasOne<User>().WithMany().HasForeignKey(l => l.UserId).OnDelete(DeleteBehavior.Cascade);
            location.HasIndex(l => new { l.UserId, l.Name }).IsUnique();
        });

        modelBuilder.Entity<Climb>(climb =>
        {
            climb.Property(c => c.Name).HasMaxLength(ValidationRules.ClimbNameMaxLength);
            climb.Property(c => c.Discipline).HasConversion<string>();
            climb.Property(c => c.GradeSystem).HasConversion<string>();
            climb.Property(c => c.ProjectStatus).HasConversion<string>();

            // Climbs belong to one user and are deleted with them.
            climb.HasOne<User>().WithMany().HasForeignKey(c => c.UserId).OnDelete(DeleteBehavior.Cascade);
            climb.HasIndex(c => new { c.UserId, c.IsProject });

            // Both columns, so the database itself refuses another user's location. NoAction for
            // the same reason as SessionClimb to Climb below.
            climb.HasOne(c => c.Location).WithMany()
                .HasForeignKey(c => new { c.LocationId, c.UserId })
                .HasPrincipalKey(l => new { l.Id, l.UserId })
                .OnDelete(DeleteBehavior.NoAction);
            climb.Navigation(c => c.Location).AutoInclude();
        });

        modelBuilder.Entity<Session>(session =>
        {
            session.Property(s => s.Title).HasMaxLength(ValidationRules.SessionTitleMaxLength);
            session.Property(s => s.Temperature).HasConversion<string>();
            session.Property(s => s.Humidity).HasConversion<string>();
            session.Property(s => s.Friction).HasConversion<string>();

            session.HasOne<User>().WithMany().HasForeignKey(s => s.UserId).OnDelete(DeleteBehavior.Cascade);
            session.HasMany(s => s.Climbs).WithOne(sc => sc.Session).OnDelete(DeleteBehavior.Cascade);
            session.HasMany(s => s.Blocks).WithOne().HasForeignKey(b => b.SessionId).OnDelete(DeleteBehavior.Cascade);
            session.HasIndex(s => new { s.UserId, s.Date });

            session.HasOne(s => s.Location).WithMany()
                .HasForeignKey(s => new { s.LocationId, s.UserId })
                .HasPrincipalKey(l => new { l.Id, l.UserId })
                .OnDelete(DeleteBehavior.NoAction);
            session.Navigation(s => s.Location).AutoInclude();

            // Each passes when its column is null.
            session.ToTable(table =>
            {
                table.HasCheckConstraint("CK_Sessions_Rating",
                    $"\"Rating\" BETWEEN {ValidationRules.SessionRatingMin} AND {ValidationRules.SessionRatingMax}");
                table.HasCheckConstraint("CK_Sessions_DurationMinutes",
                    $"\"DurationMinutes\" BETWEEN {ValidationRules.SessionDurationMinMinutes} AND {ValidationRules.SessionDurationMaxMinutes}");
                table.HasCheckConstraint("CK_Sessions_StartTime",
                    "\"StartTime\" IS NULL OR \"DurationMinutes\" IS NOT NULL");
            });
        });

        modelBuilder.Entity<SessionClimb>(sessionClimb =>
        {
            // A climb with session history can't be deleted on its own. NoAction rather than
            // Restrict, which would also stop a user being deleted along with everything they
            // own. The InitialPostgres migration makes this key wait until the end of the
            // transaction for the same reason; repeat that if the key is ever recreated.
            sessionClimb.HasOne(sc => sc.Climb).WithMany().OnDelete(DeleteBehavior.NoAction);
            sessionClimb.HasIndex(sc => new { sc.SessionId, sc.ClimbId }).IsUnique();
        });

        modelBuilder.Entity<Block>(block =>
        {
            block.Property(b => b.Type).HasConversion<string>();
            block.Property(b => b.Text).HasMaxLength(ValidationRules.BlockTextMaxLength);

            // Both columns, so the database itself refuses to tie a block to a climb in
            // another session. Not checked when SessionClimbId is null (general notes).
            block.HasOne<SessionClimb>().WithMany(sc => sc.Blocks)
                .HasForeignKey(b => new { b.SessionClimbId, b.SessionId })
                .HasPrincipalKey(sc => new { sc.Id, sc.SessionId })
                .OnDelete(DeleteBehavior.Cascade);

            // NoAction: a photo in use can't be deleted, only detached first. Unique, so a
            // retried upload can't add its photo twice.
            block.HasOne(b => b.Media).WithOne().HasForeignKey<Block>(b => b.MediaId)
                .OnDelete(DeleteBehavior.NoAction);
            block.Navigation(b => b.Media).AutoInclude();
            block.ToTable(table => table.HasCheckConstraint(
                "CK_Blocks_MediaId", "(\"Type\" = 'Text') = (\"MediaId\" IS NULL)"));
        });

        modelBuilder.Entity<Media>(media =>
        {
            // Restrict: deleting a user must remove their files first, and these rows are
            // the only record of them.
            media.HasOne<User>().WithMany().HasForeignKey(m => m.UserId).OnDelete(DeleteBehavior.Restrict);
            media.HasIndex(m => new { m.UserId, m.UploadId }).IsUnique();

            // Both columns, so the database itself refuses another user's climb. NoAction: to
            // delete a climb, set ClimbId to null on its photos first, so cleanup finds them.
            media.HasOne<Climb>().WithMany()
                .HasForeignKey(m => new { m.ClimbId, m.UserId })
                .HasPrincipalKey(c => new { c.Id, c.UserId })
                .OnDelete(DeleteBehavior.NoAction);
        });

        modelBuilder.Entity<BetaMapVersion>(version =>
        {
            version.HasOne<Climb>().WithMany().HasForeignKey(v => v.ClimbId).OnDelete(DeleteBehavior.Cascade);

            // SetNull, so deleting a session can never take the climb's current map with it.
            // BetaMapService.ReleaseVersionsAsync decides what happens to the version first.
            version.HasOne(v => v.SessionClimb).WithOne().HasForeignKey<BetaMapVersion>(v => v.SessionClimbId)
                .OnDelete(DeleteBehavior.SetNull);
            version.HasMany(v => v.Nodes).WithOne().HasForeignKey(n => n.VersionId).OnDelete(DeleteBehavior.Cascade);

            // Two edits based on the same map can't both be saved: in one version the token
            // stops the second, and in different versions the unique index does.
            version.Property(v => v.Revision).IsConcurrencyToken();
            version.HasIndex(v => new { v.ClimbId, v.Revision }).IsUnique();

            version.HasIndex(v => v.ClimbId).HasDatabaseName("IX_BetaMapVersions_Starting")
                .IsUnique().HasFilter("\"IsStarting\"");
            version.ToTable(table => table.HasCheckConstraint(
                "CK_BetaMapVersions_IsStarting", "NOT \"IsStarting\" OR \"SessionClimbId\" IS NULL"));
        });

        modelBuilder.Entity<BetaMapNode>(node =>
        {
            node.HasKey(n => new { n.VersionId, n.NodeId });
            node.Property(n => n.NodeId).ValueGeneratedNever();
            node.Property(n => n.Title).HasMaxLength(ValidationRules.BetaMapNodeTitleMaxLength);
            node.Property(n => n.Notes).HasMaxLength(ValidationRules.BetaMapNodeNotesMaxLength);

            // NoAction: a photo can't be deleted while any version of a map needs it.
            node.HasOne(n => n.Media).WithMany().HasForeignKey(n => n.MediaId).OnDelete(DeleteBehavior.NoAction);
            node.ToTable(table => table.HasCheckConstraint(
                "CK_BetaMapNodes_Place", "\"X\" BETWEEN 0 AND 1 AND \"Y\" BETWEEN 0 AND 1"));
            node.HasMany(n => n.Photos).WithOne().HasForeignKey(p => new { p.VersionId, p.NodeId })
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<BetaMapNodePhoto>(photo =>
        {
            photo.HasKey(p => new { p.VersionId, p.NodeId, p.MediaId });

            // NoAction: a photo can't be deleted while any version of a map needs it.
            photo.HasOne(p => p.Media).WithMany().HasForeignKey(p => p.MediaId).OnDelete(DeleteBehavior.NoAction);
        });

        modelBuilder.Entity<HighPoint>(highPoint =>
        {
            highPoint.Property(h => h.Note).HasMaxLength(ValidationRules.HighPointNoteMaxLength);

            // HighPointService.ReleaseAsync first hands it on if a later session needs it.
            highPoint.HasOne(h => h.SessionClimb).WithOne().HasForeignKey<HighPoint>(h => h.SessionClimbId)
                .OnDelete(DeleteBehavior.Cascade);

            highPoint.HasMany(h => h.Photos).WithOne().HasForeignKey(p => p.HighPointId)
                .OnDelete(DeleteBehavior.Cascade);

            // Two changes based on the same highpoint can't both be saved.
            highPoint.Property(h => h.Revision).IsConcurrencyToken();
        });

        modelBuilder.Entity<HighPointPhoto>(photo =>
        {
            photo.HasKey(p => new { p.HighPointId, p.MediaId });

            // NoAction: a photo can't be deleted while any session's highpoint has it.
            photo.HasOne(p => p.Media).WithMany().HasForeignKey(p => p.MediaId).OnDelete(DeleteBehavior.NoAction);
        });
    }
}
