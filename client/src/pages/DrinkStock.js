import { useState, useEffect, useCallback } from 'react';
import API from '../api';

const SIZES = ['500ml', '1L', '1.5L'];
const emptyAddForm = { name: '', '500ml': '', '1L': '', '1.5L': '' };
const emptyStockForm = { size: '', quantity: '', note: '' };

function stockOf(drink, size) {
  const value = drink?.stock?.[size];
  return value === undefined || value === null ? 0 : Number(value);
}

function parseQty(value) {
  if (value === '' || value === null || value === undefined) return null;
  const n = Number(value);
  if (Number.isNaN(n) || n < 0) return null;
  return n;
}

function totalStock(drink) {
  return SIZES.reduce((sum, size) => sum + stockOf(drink, size), 0);
}

export default function DrinkStock() {
  const [drinks, setDrinks] = useState([]);
  const [logs, setLogs] = useState([]);
  const [addForm, setAddForm] = useState(emptyAddForm);
  const [activeAction, setActiveAction] = useState(null);
  const [stockForm, setStockForm] = useState(emptyStockForm);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('success');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showAdd, setShowAdd] = useState(false);

  const fetchData = useCallback(() => {
    setLoading(true);
    Promise.all([
      API.get('/drinks'),
      API.get('/drinks/logs?limit=40'),
    ])
      .then(([drinksRes, logsRes]) => {
        setDrinks(drinksRes.data);
        setLogs(logsRes.data);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const showMessage = (text, type = 'success') => {
    setMessage(text);
    setMessageType(type);
  };

  const openAction = (drinkId, type) => {
    setActiveAction({ drinkId, type });
    setStockForm(emptyStockForm);
  };

  const handleAddDrink = async (e) => {
    e.preventDefault();
    const stock500 = parseQty(addForm['500ml'] === '' ? '0' : addForm['500ml']);
    const stock1L = parseQty(addForm['1L'] === '' ? '0' : addForm['1L']);
    const stock15L = parseQty(addForm['1.5L'] === '' ? '0' : addForm['1.5L']);

    // Allow explicit 0; empty field counts as 0 only when left blank on purpose after typing 0 is fine
    if (stock500 === null || stock1L === null || stock15L === null) {
      showMessage('Stock must be 0 or more', 'error');
      return;
    }

    setSaving(true);
    try {
      await API.post('/drinks', {
        name: addForm.name.trim(),
        stock: {
          '500ml': stock500,
          '1L': stock1L,
          '1.5L': stock15L,
        },
      });
      showMessage(`Drink "${addForm.name.trim()}" added`);
      setAddForm(emptyAddForm);
      setShowAdd(false);
      fetchData();
    } catch (err) {
      showMessage(err.response?.data?.message || 'Error adding drink', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStockAction = async (e) => {
    e.preventDefault();
    if (!activeAction) return;

    if (!stockForm.size) {
      showMessage('Please select a size', 'error');
      return;
    }

    const quantity = parseQty(stockForm.quantity);
    if (quantity === null) {
      showMessage('Enter a valid quantity (0 or more for Set, 1 or more for Use)', 'error');
      return;
    }

    if (activeAction.type === 'out' && quantity < 1) {
      showMessage('Use quantity must be at least 1', 'error');
      return;
    }

    setSaving(true);
    try {
      if (activeAction.type === 'set') {
        const drinkRow = drinks.find((d) => d._id === activeAction.drinkId);
        await API.put(`/drinks/${activeAction.drinkId}`, {
          size: stockForm.size,
          quantity,
          note: stockForm.note || 'Stock set manually',
        });
        showMessage(
          `${drinkRow?.name || 'Drink'} ${stockForm.size} set to ${quantity}`
        );
      } else {
        const res = await API.post(`/drinks/${activeAction.drinkId}/use`, {
          size: stockForm.size,
          quantity,
          note: stockForm.note,
        });
        const drink = res.data.drink;
        showMessage(`Used ${stockForm.size}. ${drink.name} ${stockForm.size} now: ${stockOf(drink, stockForm.size)}`);
      }
      setActiveAction(null);
      setStockForm(emptyStockForm);
      fetchData();
    } catch (err) {
      showMessage(err.response?.data?.message || 'Error updating stock', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (drink) => {
    if (!window.confirm(`Delete ${drink.name} from drinks?`)) return;
    try {
      await API.delete(`/drinks/${drink._id}`);
      showMessage(`${drink.name} deleted`);
      fetchData();
    } catch (err) {
      showMessage(err.response?.data?.message || 'Error deleting drink', 'error');
    }
  };

  const typeLabel = (type) => {
    if (type === 'stock_in') return 'Stock In';
    if (type === 'stock_out') return 'Used';
    if (type === 'order_use') return 'Order Use';
    if (type === 'order_restore') return 'Restored';
    return type;
  };

  const totalBottles = drinks.reduce((s, d) => s + totalStock(d), 0);
  const lowStockCount = drinks.reduce((count, d) => (
    count + SIZES.filter((size) => stockOf(d, size) <= 5).length
  ), 0);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Drinks</h1>
          <p className="subtitle">
            Stock for each drink by size (500ml, 1L, 1.5L) — reduces when used in restaurant orders
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowAdd(!showAdd)}>
          {showAdd ? 'Cancel' : '+ Add Drink'}
        </button>
      </div>

      {message && (
        <div className={`alert alert-${messageType === 'error' ? 'error' : 'success'}`}>
          {message}
        </div>
      )}

      {showAdd && (
        <div className="card form-card">
          <h3>Add New Drink</h3>
          <form onSubmit={handleAddDrink}>
            <div className="form-grid">
              <div className="form-group">
                <label>Drink Name</label>
                <input
                  value={addForm.name}
                  onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                  placeholder="e.g. Sprite"
                  required
                />
              </div>
              {SIZES.map((size) => (
                <div className="form-group" key={size}>
                  <label>{size} Stock</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={addForm[size]}
                    onChange={(e) => setAddForm({ ...addForm, [size]: e.target.value })}
                    placeholder="Enter stock (0 allowed)"
                  />
                </div>
              ))}
            </div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Add Drink'}
            </button>
          </form>
        </div>
      )}

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon">🥤</div>
          <div>
            <p className="stat-label">Drinks</p>
            <p className="stat-value">{drinks.length}</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">📦</div>
          <div>
            <p className="stat-label">Total Bottles</p>
            <p className="stat-value">{totalBottles}</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">⚠️</div>
          <div>
            <p className="stat-label">Low / Empty Sizes</p>
            <p className="stat-value">{lowStockCount}</p>
          </div>
        </div>
      </div>

      <div className="card">
        <h3>Current Stock by Size</h3>
        {loading ? (
          <p className="empty-text">Loading...</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Drink</th>
                <th>500ml</th>
                <th>1L</th>
                <th>1.5L</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {drinks.length === 0 ? (
                <tr><td colSpan="5" className="empty-text">No drinks yet</td></tr>
              ) : drinks.map((drink) => (
                <tr key={drink._id}>
                  <td><strong>{drink.name}</strong></td>
                  {SIZES.map((size) => {
                    const qty = stockOf(drink, size);
                    return (
                      <td key={size}>
                        <span className={`badge ${qty <= 5 ? 'badge-pending' : 'badge-completed'}`}>
                          {qty}
                        </span>
                      </td>
                    );
                  })}
                  <td>
                    <div className="header-actions">
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => openAction(drink._id, 'set')}
                      >
                        Set Stock
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        onClick={() => openAction(drink._id, 'out')}
                      >
                        Use
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => handleDelete(drink)}
                      >
                        Delete
                      </button>
                    </div>
                    {activeAction?.drinkId === drink._id && (
                      <form onSubmit={handleStockAction} style={{ marginTop: 12 }}>
                        <div className="form-grid">
                          <div className="form-group">
                            <label>Size</label>
                            <select
                              value={stockForm.size}
                              onChange={(e) => setStockForm({ ...stockForm, size: e.target.value })}
                              required
                            >
                              <option value="">Select size</option>
                              {SIZES.map((size) => (
                                <option key={size} value={size}>
                                  {size} (now {stockOf(drink, size)})
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="form-group">
                            <label>
                              {activeAction.type === 'set' ? 'Stock quantity (0 allowed)' : 'Use quantity'}
                            </label>
                            <input
                              type="number"
                              min={activeAction.type === 'set' ? '0' : '1'}
                              step="1"
                              value={stockForm.quantity}
                              onChange={(e) => setStockForm({ ...stockForm, quantity: e.target.value })}
                              placeholder={activeAction.type === 'set' ? 'e.g. 0, 10, 25' : 'e.g. 1'}
                              required
                              autoFocus
                            />
                          </div>
                          <div className="form-group">
                            <label>Note (optional)</label>
                            <input
                              value={stockForm.note}
                              onChange={(e) => setStockForm({ ...stockForm, note: e.target.value })}
                              placeholder="e.g. Delivery / Guest room"
                            />
                          </div>
                        </div>
                        <div className="header-actions">
                          <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                            {saving ? 'Saving...' : 'Save'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setActiveAction(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <h3>Recent Stock Activity</h3>
        <table className="table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Drink</th>
              <th>Size</th>
              <th>Type</th>
              <th>Qty</th>
              <th>Balance</th>
              <th>Note</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 ? (
              <tr><td colSpan="7" className="empty-text">No activity yet</td></tr>
            ) : logs.map((log) => (
              <tr key={log._id}>
                <td>{new Date(log.createdAt).toLocaleString()}</td>
                <td>{log.drinkName}</td>
                <td>{log.size || '—'}</td>
                <td>{typeLabel(log.type)}</td>
                <td>{log.type === 'stock_in' || log.type === 'order_restore' ? '+' : '-'}{log.quantity}</td>
                <td>{log.balanceAfter}</td>
                <td>{log.note || (log.orderNumber ? log.orderNumber : '—')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
