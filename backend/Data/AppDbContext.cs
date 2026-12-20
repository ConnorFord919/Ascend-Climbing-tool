using Ascend.Api.Models;
using Ascend.Api.Validation;
using Microsoft.EntityFrameworkCore;

namespace Ascend.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options)
        : base(options)
    {
    }

    public DbSet<User> Users => Set<User>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<User>(user =>
        {
            user.Property(u => u.Username).HasMaxLength(ValidationRules.UsernameMaxLength);
            user.Property(u => u.Email).HasMaxLength(ValidationRules.EmailMaxLength);

            // The database is the final authority on uniqueness: this index catches
            // two simultaneous registrations that both pass the service's AnyAsync
            // check. SQLite's default BINARY collation keeps it case-sensitive,
            // matching the service's lookups.
            user.HasIndex(u => u.Username).IsUnique();

            // Owned types: extra columns on Users, always loaded with the user. Marked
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
    }
}
