import { useState, useEffect, useCallback } from 'react';
import API from '../api';

const PORTION = '500g';
const emptyAddForm = { name: '', stock: '' };
const emptyActionForm = { quantity: '', note: '' };

function parseQty(value) {
  if (value === '' || value === null || value === undefined) return null;
  const n = Number(value);
  if (Number.isNaN(n) || n < 0) return null;
  return n;
}

export default function MealPortions() {
  const [meals, setMeals] = useState([]);
  const [logs, setLogs] = useState([]);
  const [addForm, setAddForm] = useState(emptyAddForm);
  const [activeAction, setActiveAction] = useState(null);
  const [actionForm, setActionForm] = useState(emptyActionForm);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('success');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showAdd, setShowAdd] = useState(false);

  const fetchData = useCallback(() => {
    setLoading(true);
    Promise.all([
      API.get('/meals'),
      API.get('/meals/logs?limit=40'),
    ])
      .then(([mealsRes, logsRes]) => {
        setMeals(mealsRes.data);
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

  const openAction = (mealId, type) => {
    setActiveAction({ mealId, type });
    setActionForm(emptyActionForm);
  };

  const handleAddMeal = async (e) => {
    e.preventDefault();
    const stock = parseQty(addForm.stock === '' ? '0' : addForm.stock);
    if (stock === null) {
      showMessage('Portions must be 0 or more', 'error');
      return;
    }

    setSaving(true);
    try {
      await API.post('/meals', {
        name: addForm.name.trim(),
        stock,
      });
      showMessage(`Meal "${addForm.name.trim()}" added`);
      setAddForm(emptyAddForm);
      setShowAdd(false);
      fetchData();
    } catch (err) {
      showMessage(err.response?.data?.message || 'Error adding meal', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAction = async (e) => {
    e.preventDefault();
    if (!activeAction) return;

    const quantity = parseQty(actionForm.quantity);
    if (quantity === null) {
      showMessage('Enter a valid quantity', 'error');
      return;
    }

    if (activeAction.type !== 'set' && quantity < 1) {
      showMessage('Quantity must be at least 1', 'error');
      return;
    }

    setSaving(true);
    try {
      const mealRow = meals.find((m) => m._id === activeAction.mealId);

      if (activeAction.type === 'set') {
        await API.put(`/meals/${activeAction.mealId}`, {
          quantity,
          note: actionForm.note || 'Portion set manually',
        });
        showMessage(
          `${mealRow?.name || 'Meal'} ${PORTION} set to ${quantity} portions`
        );
      } else if (activeAction.type === 'make') {
        const res = await API.post(`/meals/${activeAction.mealId}/make`, {
          quantity,
          note: actionForm.note,
        });
        showMessage(
          `Made ${quantity} × ${PORTION}. ${res.data.meal.name} now: ${res.data.meal.stock}`
        );
      } else {
        const res = await API.post(`/meals/${activeAction.mealId}/use`, {
          quantity,
          note: actionForm.note,
        });
        showMessage(
          `Used ${quantity} × ${PORTION}. ${res.data.meal.name} now: ${res.data.meal.stock}`
        );
      }

      setActiveAction(null);
      setActionForm(emptyActionForm);
      fetchData();
    } catch (err) {
      showMessage(err.response?.data?.message || 'Error updating portions', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (meal) => {
    if (!window.confirm(`Delete ${meal.name} from meals?`)) return;
    try {
      await API.delete(`/meals/${meal._id}`);
      showMessage(`${meal.name} deleted`);
      fetchData();
    } catch (err) {
      showMessage(err.response?.data?.message || 'Error deleting meal', 'error');
    }
  };

  const typeLabel = (type) => {
    if (type === 'stock_in') return 'Stock In';
    if (type === 'stock_out') return 'Used';
    if (type === 'made') return 'Made';
    return type;
  };

  const actionLabel = () => {
    if (!activeAction) return 'Save';
    if (activeAction.type === 'set') return 'Set Portions';
    if (activeAction.type === 'make') return 'Make Portions';
    return 'Use Portions';
  };

  const totalPortions = meals.reduce((s, m) => s + (Number(m.stock) || 0), 0);
  const lowCount = meals.filter((m) => (Number(m.stock) || 0) <= 5).length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Meal Portion</h1>
          <p className="subtitle">
            Track meal portions at {PORTION} each — make, set, or use portions
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowAdd(!showAdd)}>
          {showAdd ? 'Cancel' : '+ Add Meal'}
        </button>
      </div>

      {message && (
        <div className={`alert alert-${messageType === 'error' ? 'error' : 'success'}`}>
          {message}
        </div>
      )}

      {showAdd && (
        <div className="card form-card">
          <h3>Add New Meal</h3>
          <form onSubmit={handleAddMeal}>
            <div className="form-grid">
              <div className="form-group">
                <label>Meal Name</label>
                <input
                  value={addForm.name}
                  onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                  placeholder="e.g. Rice & Curry"
                  required
                />
              </div>
              <div className="form-group">
                <label>{PORTION} Portions</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={addForm.stock}
                  onChange={(e) => setAddForm({ ...addForm, stock: e.target.value })}
                  placeholder="Enter portions (0 allowed)"
                />
              </div>
            </div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Add Meal'}
            </button>
          </form>
        </div>
      )}

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon">🍲</div>
          <div>
            <p className="stat-label">Meals</p>
            <p className="stat-value">{meals.length}</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">⚖️</div>
          <div>
            <p className="stat-label">Total {PORTION} Portions</p>
            <p className="stat-value">{totalPortions}</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">⚠️</div>
          <div>
            <p className="stat-label">Low / Empty</p>
            <p className="stat-value">{lowCount}</p>
          </div>
        </div>
      </div>

      <div className="card">
        <h3>Current Meal Portions ({PORTION})</h3>
        {loading ? (
          <p className="empty-text">Loading...</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Meal</th>
                <th>Portion Size</th>
                <th>Portions Available</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {meals.length === 0 ? (
                <tr><td colSpan="4" className="empty-text">No meals yet</td></tr>
              ) : meals.map((meal) => {
                const qty = Number(meal.stock) || 0;
                return (
                  <tr key={meal._id}>
                    <td><strong>{meal.name}</strong></td>
                    <td>{PORTION}</td>
                    <td>
                      <span className={`badge ${qty <= 5 ? 'badge-pending' : 'badge-completed'}`}>
                        {qty}
                      </span>
                    </td>
                    <td>
                      <div className="header-actions">
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() => openAction(meal._id, 'make')}
                        >
                          Make
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          onClick={() => openAction(meal._id, 'set')}
                        >
                          Set
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          onClick={() => openAction(meal._id, 'out')}
                        >
                          Use
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => handleDelete(meal)}
                        >
                          Delete
                        </button>
                      </div>
                      {activeAction?.mealId === meal._id && (
                        <form onSubmit={handleAction} style={{ marginTop: 12 }}>
                          <div className="form-grid">
                            <div className="form-group">
                              <label>
                                {activeAction.type === 'set'
                                  ? `${PORTION} portions (0 allowed)`
                                  : activeAction.type === 'make'
                                    ? `Make how many ${PORTION}?`
                                    : `Use how many ${PORTION}?`}
                              </label>
                              <input
                                type="number"
                                min={activeAction.type === 'set' ? '0' : '1'}
                                step="1"
                                value={actionForm.quantity}
                                onChange={(e) =>
                                  setActionForm({ ...actionForm, quantity: e.target.value })
                                }
                                placeholder={
                                  activeAction.type === 'set' ? 'e.g. 0, 10, 25' : 'e.g. 1'
                                }
                                required
                                autoFocus
                              />
                            </div>
                            <div className="form-group">
                              <label>Note (optional)</label>
                              <input
                                value={actionForm.note}
                                onChange={(e) =>
                                  setActionForm({ ...actionForm, note: e.target.value })
                                }
                                placeholder="e.g. Lunch prep / Guest meal"
                              />
                            </div>
                          </div>
                          <div className="header-actions">
                            <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                              {saving ? 'Saving...' : actionLabel()}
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
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <h3>Recent Portion Activity</h3>
        <table className="table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Meal</th>
              <th>Portion</th>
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
                <td>{log.mealName}</td>
                <td>{log.portion || PORTION}</td>
                <td>{typeLabel(log.type)}</td>
                <td>
                  {log.type === 'stock_in' || log.type === 'made' ? '+' : '-'}
                  {log.quantity}
                </td>
                <td>{log.balanceAfter}</td>
                <td>{log.note || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
