using Microsoft.Extensions.Configuration;
using Npgsql;

namespace Shared;

public static class DatabaseSettings
{
    /// <summary>
    /// Builds the connection string for one service's database. DATABASE_URL_UNPOOLED is the
    /// server address, such as postgresql://user:password@host/any. Neon sets it on Vercel.
    /// Both services use the same server, but each has its own database there.
    /// </summary>
    public static string GetDatabase(this IConfiguration configuration, string databaseName)
    {
        var value = configuration["DATABASE_URL_UNPOOLED"]
            ?? throw new InvalidOperationException("DATABASE_URL_UNPOOLED, the PostgreSQL address, is missing.");

        var url = new Uri(value);
        var user = url.UserInfo.Split(':', 2);

        return new NpgsqlConnectionStringBuilder
        {
            Host = url.Host,
            Port = url.IsDefaultPort || url.Port < 0 ? 5432 : url.Port,
            Username = Uri.UnescapeDataString(user[0]),
            Password = user.Length > 1 ? Uri.UnescapeDataString(user[1]) : null,
            Database = databaseName,
            // Check the server's certificate whenever the address asks for encryption.
            SslMode = url.Query.Contains("sslmode=require") ? SslMode.VerifyFull : SslMode.Prefer
        }.ConnectionString;
    }
}
