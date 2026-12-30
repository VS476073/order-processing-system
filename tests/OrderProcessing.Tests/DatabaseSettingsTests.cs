using Microsoft.Extensions.Configuration;
using Npgsql;
using Shared;

namespace OrderProcessing.Tests;

public class DatabaseSettingsTests
{
    [Fact]
    public void A_hosted_address_keeps_its_login_and_checks_the_certificate()
    {
        var settings = Read("postgresql://owner:p%40ss@db.example.com/neondb?sslmode=require&channel_binding=require");

        Assert.Equal("db.example.com", settings.Host);
        Assert.Equal(5432, settings.Port);
        Assert.Equal("owner", settings.Username);
        Assert.Equal("p@ss", settings.Password);
        Assert.Equal("orders", settings.Database);
        Assert.Equal(SslMode.VerifyFull, settings.SslMode);
    }

    [Fact]
    public void A_local_address_works_without_encryption()
    {
        var settings = Read("postgresql://postgres:postgres@localhost:6000/postgres");

        Assert.Equal(6000, settings.Port);
        Assert.Equal(SslMode.Prefer, settings.SslMode);
    }

    private static NpgsqlConnectionStringBuilder Read(string url)
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["DATABASE_URL_UNPOOLED"] = url })
            .Build();
        return new NpgsqlConnectionStringBuilder(configuration.GetDatabase("orders"));
    }
}
