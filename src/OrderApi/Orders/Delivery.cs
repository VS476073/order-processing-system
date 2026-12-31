using System.Text.Json.Serialization;

namespace OrderApi.Orders;

[JsonConverter(typeof(JsonStringEnumConverter<DeliveryMethod>))]
public enum DeliveryMethod
{
    Standard,
    Express
}

/// <summary>What delivery costs and how long the demo courier takes. The browser shows the same prices.</summary>
public static class Delivery
{
    public const decimal FreeFrom = 999;

    public static decimal Fee(DeliveryMethod method, decimal itemsTotal) => method switch
    {
        DeliveryMethod.Express => 199,
        _ => itemsTotal >= FreeFrom ? 0 : 79
    };

    /// <summary>Minutes instead of days, so that a visitor can watch an order arrive.</summary>
    public static (TimeSpan ToShip, TimeSpan ToDeliver) DemoTimes(DeliveryMethod method) => method switch
    {
        DeliveryMethod.Express => (TimeSpan.FromMinutes(1), TimeSpan.FromMinutes(1)),
        _ => (TimeSpan.FromMinutes(2), TimeSpan.FromMinutes(3))
    };
}
