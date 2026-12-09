using Ascend.Api.Models;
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
            user.Property(u => u.Username).HasMaxLength(32);

            // The database is the final authority on uniqueness: this index catches
            // two simultaneous registrations that both pass the service's AnyAsync
            // check. SQLite's default BINARY collation keeps it case-sensitive,
            // matching the service's lookups.
            user.HasIndex(u => u.Username).IsUnique();
        });
    }
}
