// The same rules as Delivery.cs in the Order API, which calculates the price that is really charged.
export const FREE_FROM = 999;

export const DELIVERY = {
  Standard: { label: 'Standard delivery', minutes: 5, fee: (items) => (items >= FREE_FROM ? 0 : 79) },
  Express: { label: 'Express delivery', minutes: 2, fee: () => 199 },
};
