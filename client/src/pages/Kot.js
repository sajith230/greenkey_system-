import { useState, useEffect, useCallback } from 'react';
import API from '../api';

function formatRs(n) {
  return `Rs. ${Number(n || 0).toLocaleString()}`;
}

function localDateStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const STATUS_LABELS = {
  pending: 'Pending',
  preparing: 'Preparing',
  served: 'Served',
  cancelled: 'Cancelled',
};

export default function Kot() {
  const [date, setDate] = useState(localDateStr());
  const [summary, setSummary] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [items, setItems] = useState([{ name: '', quantity: 1, note: '' }]);
  const [form, setForm] = useState({ tableNumber: '', note: '', kotDate: localDateStr() });
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('success');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchSummary = useCallback(() => {
    setLoading(true);
    API.get(`/kot/summary?date=${date}`)
      .then((res) => setSummary(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [date]);

  useEffect(() => { fetchSummary(); }, [fetchSummary]);

  useEffect(() => {
    setForm((prev) => ({ ...prev, kotDate: date }));
  }, [date]);

  const addItem = () => setItems([...items, { name: '', quantity: 1, note: '' }]);
  const removeItem = (i) => setItems(items.filter((_, idx) => idx !== i));
  const updateItem = (i, field, value) => {
    const updated = [...items];
    updated[i][field] = value;
    setItems(updated);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validItems = items.filter((i) => i.name.trim());
    if (validItems.length === 0) return;

    setSaving(true);
    try {
      await API.post('/kot', {
        tableNumber: form.tableNumber,
        note: form.note,
        date: form.kotDate,
        items: validItems.map((i) => ({
          name: i.name.trim(),
          quantity: Number(i.quantity) || 1,
          note: i.note || '',
        })),
      });
      setMessage(`KOT created for ${form.kotDate}`);
      setMessageType('success');
      setShowForm(false);
      setItems([{ name: '', quantity: 1, note: '' }]);
      setForm({ tableNumber: '', note: '', kotDate: date });
      fetchSummary();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Error creating KOT');
      setMessageType('error');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id, status) => {
    try {
      await API.put(`/kot/${id}`, { status });
      fetchSummary();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Error updating status');
      setMessageType('error');
    }
  };

  const handleDelete = async (id, kotNumber) => {
    if (!window.confirm(`Delete ${kotNumber}?`)) return;
    try {
      await API.delete(`/kot/${id}`);
      setMessage('KOT deleted');
      setMessageType('success');
      fetchSummary();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Error deleting KOT');
      setMessageType('error');
    }
  };

  const orders = summary?.orders || [];
  const byStatus = summary?.byStatus || {};

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>KOT — Kitchen Order Tickets</h1>
          <p className="subtitle">Enter and track kitchen orders by date</p>
        </div>
        <div className="header-actions">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="date-input"
          />
          <button className="btn btn-secondary" onClick={fetchSummary} disabled={loading}>
            {loading ? 'Loading...' : '🔄 Refresh'}
          </button>
          <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
            {showForm ? 'Cancel' : '+ New KOT'}
          </button>
        </div>
      </div>

      {message && (
        <div className={`alert alert-${messageType === 'error' ? 'error' : 'success'}`}>
          {message}
        </div>
      )}

      <div className="stats-grid">
        <div className="stat-card">
          <div>
            <p className="stat-label">Total KOTs ({date})</p>
            <p className="stat-value">{summary?.count || 0}</p>
          </div>
        </div>
        <div className="stat-card" style={{ borderTopColor: '#e9c46a' }}>
          <div>
            <p className="stat-label">Pending</p>
            <p className="stat-value">{byStatus.pending || 0}</p>
          </div>
        </div>
        <div className="stat-card" style={{ borderTopColor: '#457b9d' }}>
          <div>
            <p className="stat-label">Preparing</p>
            <p className="stat-value">{byStatus.preparing || 0}</p>
          </div>
        </div>
        <div className="stat-card income-card">
          <div>
            <p className="stat-label">Served</p>
            <p className="stat-value">{byStatus.served || 0}</p>
          </div>
        </div>
        <div className="stat-card" style={{ borderTopColor: '#e63946' }}>
          <div>
            <p className="stat-label">Total Items</p>
            <p className="stat-value">{summary?.totalItems || 0}</p>
          </div>
        </div>
      </div>

      {showForm && (
        <div className="card form-card">
          <h3>New Kitchen Order Ticket</h3>
          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="form-group">
                <label>KOT Date</label>
                <input
                  type="date"
                  value={form.kotDate}
                  onChange={(e) => setForm({ ...form, kotDate: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Table Number</label>
                <input
                  value={form.tableNumber}
                  onChange={(e) => setForm({ ...form, tableNumber: e.target.value })}
                  placeholder="e.g. T1"
                />
              </div>
              <div className="form-group">
                <label>Note</label>
                <input
                  value={form.note}
                  onChange={(e) => setForm({ ...form, note: e.target.value })}
                  placeholder="Special instructions"
                />
              </div>
            </div>

            <h4>Order Items</h4>
            {items.map((item, i) => (
              <div key={i} className="order-item-row" style={{ flexWrap: 'wrap', gap: 8 }}>
                <input
                  placeholder="Item name"
                  value={item.name}
                  onChange={(e) => updateItem(i, 'name', e.target.value)}
                  required
                  style={{ flex: 2, minWidth: 160 }}
                />
                <input
                  type="number"
                  placeholder="Qty"
                  value={item.quantity}
                  onChange={(e) => updateItem(i, 'quantity', e.target.value)}
                  min="1"
                  style={{ width: 70 }}
                />
                <input
                  placeholder="Item note"
                  value={item.note}
                  onChange={(e) => updateItem(i, 'note', e.target.value)}
                  style={{ flex: 1, minWidth: 120 }}
                />
                {items.length > 1 && (
                  <button type="button" className="btn btn-sm btn-danger" onClick={() => removeItem(i)}>×</button>
                )}
              </div>
            ))}
            <button type="button" className="btn btn-secondary btn-sm" onClick={addItem} style={{ marginBottom: 16 }}>
              + Add Item
            </button>

            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Create KOT'}
            </button>
          </form>
        </div>
      )}

      <div className="card">
        <h3>KOTs for {date} ({orders.length})</h3>
        <table className="table">
          <thead>
            <tr>
              <th>KOT #</th>
              <th>Table</th>
              <th>Items</th>
              <th>Status</th>
              <th>Time</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 ? (
              <tr><td colSpan="6" className="empty-text">No KOTs for this date</td></tr>
            ) : orders.map((o) => (
              <tr key={o._id}>
                <td><strong>{o.kotNumber}</strong></td>
                <td>{o.tableNumber || '—'}</td>
                <td>
                  {o.items.map((i) => (
                    <span key={`${o._id}-${i.name}`}>
                      {i.name} x{i.quantity}{i.note ? ` (${i.note})` : ''}
                      {' · '}
                    </span>
                  ))}
                  {o.note && <small><br />Note: {o.note}</small>}
                </td>
                <td>
                  <span className={`badge badge-${o.status === 'served' ? 'completed' : o.status === 'cancelled' ? 'cancelled' : 'pending'}`}>
                    {STATUS_LABELS[o.status] || o.status}
                  </span>
                </td>
                <td>{new Date(o.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                <td className="action-cell">
                  {o.status === 'pending' && (
                    <button type="button" className="btn btn-sm btn-secondary" onClick={() => handleStatusChange(o._id, 'preparing')}>
                      Preparing
                    </button>
                  )}
                  {o.status === 'preparing' && (
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => handleStatusChange(o._id, 'served')}>
                      Served
                    </button>
                  )}
                  {o.status !== 'cancelled' && o.status !== 'served' && (
                    <button type="button" className="btn btn-sm btn-danger" onClick={() => handleStatusChange(o._id, 'cancelled')}>
                      Cancel
                    </button>
                  )}
                  <button type="button" className="btn btn-sm btn-danger" onClick={() => handleDelete(o._id, o.kotNumber)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
