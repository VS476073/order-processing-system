export default function OrderList({ orders, products }) {
  const productName = (id) => products.find((product) => product.id === id)?.name ?? id;

  return (
    <section className="card">
      <h2>Latest orders</h2>
      {orders.length === 0 ? (
        <p>No orders yet. Place the first one.</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Customer</th>
                <th>Product</th>
                <th>Qty</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>{new Date(order.createdAt).toLocaleTimeString()}</td>
                  <td>{order.customerName}</td>
                  <td>{productName(order.productId)}</td>
                  <td>{order.quantity}</td>
                  <td>
                    <span className={`status ${order.status.toLowerCase()}`}>{order.status}</span>
                    {order.rejectionReason && <small>{order.rejectionReason}</small>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
