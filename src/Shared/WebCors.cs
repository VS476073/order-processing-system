using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Shared;

public static class WebCors
{
    /// <summary>
    /// Lets the React page call this service from another address, such as Vercel.
    /// Set Cors:AllowedOrigin to the page's address. On your own machine it is not needed,
    /// because the page and the services share one address there.
    /// </summary>
    public static void UseWebCors(this WebApplication app)
    {
        var origin = app.Configuration["Cors:AllowedOrigin"]?.TrimEnd('/');
        if (string.IsNullOrEmpty(origin))
        {
            return;
        }

        // SignalR sends credentials by default, so they must be allowed for this one address.
        app.UseCors(policy => policy.WithOrigins(origin).AllowAnyHeader().AllowAnyMethod().AllowCredentials());
    }
}
