import { useState, useEffect } from 'react';
import API from '../api';

const SIZES = ['500ml', '1L', '1.5L'];

function formatRs(n) {
  return `Rs. ${Number(n || 0).toLocaleString()}`;
}

function stockOf(drink, size) {
  return Number(drink?.stock?.[size] || 0);
}

export default function Restaurant() {
  const [orders, setOrders] = useState([]);
  const [drinks, setDrinks] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [items, setItems] = useState([{ name: '', drinkName: '', size: '', quantity: 1, price: '', isDrink: false }]);
  const [form, setForm] = useState({ tableNumber: '', paymentMethod: 'cash', discount: 0, note: '' });
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('success');

  const fetchOrders = () => {
    API.get('/restaurant').then((res) => setOrders(res.data)).catch(console.error);
  };

  const fetchDrinks = () => {
    API.get('/drinks').then((res) => setDrinks(res.data)).catch(console.error);
  };

  useEffect(() => {
    fetchOrders();
    fetchDrinks();
  }, []);

  const addItem = () => setItems([...items, { name: '', drinkName: '', size: '', quantity: 1, price: '', isDrink: false }]);
  const removeItem = (i) => setItems(items.filter((_, idx) => idx !== i));
  const updateItem = (i, field, value) => {
    const updated = [...items];
    updated[i][field] = value;
    setItems(updated);
  };

  const selectDrink = (i, drinkName) => {
    const updated = [...items];
    if (!drinkName) {
      updated[i] = { ...updated[i], name: '', drinkName: '', size: '', isDrink: false };
    } else {
      updated[i] = {
        ...updated[i],
        drinkName,
        size: updated[i].size || '500ml',
        name: `${drinkName} ${updated[i].size || '500ml'}`,
        isDrink: true,
      };
    }
    setItems(updated);
  };

  const selectSize = (i, size) => {
    const updated = [...items];
    const drinkName = updated[i].drinkName;
    updated[i] = {
      ...updated[i],
      size,
      name: drinkName ? `${drinkName} ${size}` : '',
    };
    setItems(updated);
  };

  const subtotal = items.reduce((s, item) => s + (Number(item.quantity) * Number(item.price) || 0), 0);
  const total = subtotal - (Number(form.discount) || 0);

  const drinkStockHint = (drinkName, size) => {
    const drink = drinks.find((d) => d.name.toLowerCase() === String(drinkName).toLowerCase());
    if (!drink || !size) return null;
    return stockOf(drink, size);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validItems = items.filter((i) => i.name && i.price);
    if (validItems.length === 0) return;

    try {
      await API.post('/restaurant', {
        ...form,
        items: validItems.map((i) => ({
          name: i.name,
          quantity: Number(i.quantity),
          price: Number(i.price),
        })),
        subtotal,
        total,
        discount: Number(form.discount) || 0,
      });
      setMessage('Order created! Drink stock updated if drinks were included.');
      setMessageType('success');
      setShowForm(false);
      setItems([{ name: '', drinkName: '', size: '', quantity: 1, price: '', isDrink: false }]);
      setForm({ tableNumber: '', paymentMethod: 'cash', discount: 0, note: '' });
      fetchOrders();
      fetchDrinks();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Error creating order');
      setMessageType('error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Restaurant</h1>
          <p className="subtitle">Manage restaurant orders and billing</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : '+ New Order'}
        </button>
      </div>

      {message && (
        <div className={`alert alert-${messageType === 'error' ? 'error' : 'success'}`}>
          {message}
        </div>
      )}

      {showForm && (
        <div className="card form-card">
          <h3>New Restaurant Order</h3>
          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="form-group">
                <label>Table Number</label>
                <input value={form.tableNumber} onChange={(e) => setForm({ ...form, tableNumber: e.target.value })} placeholder="e.g. T1" />
              </div>
              <div className="form-group">
                <label>Payment Method</label>
                <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}>
                  <option value="cash">Cash</option>
                  <option value="card">Card</option>
                  <option value="room_charge">Room Charge</option>
                </select>
              </div>
              <div className="form-group">
                <label>Discount (Rs.)</label>
                <input type="number" value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} min="0" />
              </div>
            </div>

            <h4>Order Items</h4>
            {drinks.length > 0 && (
              <p className="subtitle" style={{ marginBottom: 12 }}>
                For drinks, pick drink + size (500ml / 1L / 1.5L) so stock reduces automatically.
              </p>
            )}
            {items.map((item, i) => {
              const stockLeft = drinkStockHint(item.drinkName, item.size);
              return (
                <div key={i} className="order-item-row" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <select
                    value={item.isDrink ? item.drinkName : ''}
                    onChange={(e) => selectDrink(i, e.target.value)}
                    style={{ minWidth: 140 }}
                  >
                    <option value="">Food / other…</option>
                    {drinks.map((d) => (
                      <option key={d._id} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                  {item.isDrink && (
                    <select
                      value={item.size}
                      onChange={(e) => selectSize(i, e.target.value)}
                      style={{ minWidth: 100 }}
                      required
                    >
                      {SIZES.map((size) => {
                        const left = drinkStockHint(item.drinkName, size);
                        return (
                          <option key={size} value={size} disabled={left < 1}>
                            {size} ({left} left)
                          </option>
                        );
                      })}
                    </select>
                  )}
                  {!item.isDrink && (
                    <input
                      placeholder="Item name"
                      value={item.name}
                      onChange={(e) => updateItem(i, 'name', e.target.value)}
                      required
                    />
                  )}
                  {item.isDrink && (
                    <span style={{ fontSize: 13, color: '#666', minWidth: 90 }}>
                      Stock: {stockLeft ?? '—'}
                    </span>
                  )}
                  <input
                    type="number"
                    placeholder="Qty"
                    value={item.quantity}
                    onChange={(e) => updateItem(i, 'quantity', e.target.value)}
                    min="1"
                    max={item.isDrink && stockLeft != null ? stockLeft : undefined}
                    style={{ width: 70 }}
                  />
                  <input
                    type="number"
                    placeholder="Price"
                    value={item.price}
                    onChange={(e) => updateItem(i, 'price', e.target.value)}
                    min="0"
                    style={{ width: 100 }}
                    required
                  />
                  <span className="item-total">{formatRs(item.quantity * item.price)}</span>
                  {items.length > 1 && (
                    <button type="button" className="btn btn-sm btn-danger" onClick={() => removeItem(i)}>×</button>
                  )}
                </div>
              );
            })}
            <button type="button" className="btn btn-secondary btn-sm" onClick={addItem} style={{ marginBottom: 16 }}>+ Add Item</button>

            <div className="order-totals">
              <div>Subtotal: <strong>{formatRs(subtotal)}</strong></div>
              <div>Discount: <strong>{formatRs(form.discount)}</strong></div>
              <div className="order-total">Total: <strong>{formatRs(total)}</strong></div>
            </div>

            <button type="submit" className="btn btn-primary">Complete Order</button>
          </form>
        </div>
      )}

      <div className="card">
        <h3>All Orders</h3>
        <table className="table">
          <thead>
            <tr><th>Order #</th><th>Table</th><th>Items</th><th>Total</th><th>Payment</th><th>Date</th><th>Status</th></tr>
          </thead>
          <tbody>
            {orders.length === 0 ? (
              <tr><td colSpan="7" className="empty-text">No orders yet</td></tr>
            ) : orders.map((o) => (
              <tr key={o._id}>
                <td><strong>{o.orderNumber}</strong></td>
                <td>{o.tableNumber || '-'}</td>
                <td>{o.items.map((i) => `${i.name} x${i.quantity}`).join(', ')}</td>
                <td>{formatRs(o.total)}</td>
                <td>{o.paymentMethod}</td>
                <td>{new Date(o.createdAt).toLocaleString()}</td>
                <td><span className={`badge badge-${o.status}`}>{o.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
