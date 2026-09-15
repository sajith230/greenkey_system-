import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import API from '../api';

function formatRs(n) {
  return `Rs. ${Number(n || 0).toLocaleString()}`;
}

function formatBillDate(date) {
  return new Date(date).toLocaleDateString();
}

function formatBillTime(date) {
  return new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

const getEmptyPendingForm = (billDate = new Date().toISOString().split('T')[0]) => ({
  billType: 'room',
  customerName: '',
  description: '',
  amount: '',
  reference: '',
  note: '',
  billDate,
});
const BILL_TYPE_LABELS = { room: 'Room', restaurant: 'Restaurant', other: 'Other' };

export default function PendingBills() {
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(getEmptyPendingForm());
  const [actionId, setActionId] = useState(null);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('success');
  const [history, setHistory] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historySearch, setHistorySearch] = useState('');
  const [historyStatus, setHistoryStatus] = useState('all');

  const fetchBills = useCallback(() => {
    setLoading(true);
    API.get(`/cashier/pending-bills?date=${date}`)
      .then((res) => setData(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [date]);

  const fetchHistory = useCallback(() => {
    setHistoryLoading(true);
    const params = new URLSearchParams();
    if (historySearch.trim()) params.set('search', historySearch.trim());
    if (historyStatus !== 'all') params.set('status', historyStatus);
    API.get(`/cashier/pending-bills/history?${params.toString()}`)
      .then((res) => setHistory(res.data))
      .catch(console.error)
      .finally(() => setHistoryLoading(false));
  }, [historySearch, historyStatus]);

  useEffect(() => { fetchBills(); }, [fetchBills]);

  useEffect(() => {
    const timer = setTimeout(() => { fetchHistory(); }, 300);
    return () => clearTimeout(timer);
  }, [fetchHistory]);

  const refreshAll = () => {
    fetchBills();
    fetchHistory();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setActionId('save');
    try {
      await API.post('/cashier/pending-bills', {
        billType: form.billType,
        customerName: form.customerName,
        description: form.description,
        amount: Number(form.amount),
        reference: form.reference,
        note: form.note,
        date: form.billDate,
      });
      setMessage('Pending bill recorded — not counted in cash until collected');
      setMessageType('success');
      setShowForm(false);
      setForm(getEmptyPendingForm(date));
      if (form.billDate !== date) {
        setDate(form.billDate);
      } else {
        refreshAll();
      }
    } catch (err) {
      const status = err.response?.status;
      const msg = err.response?.data?.message
        || (status === 404
          ? 'Could not save — please restart the server (run npm start in the server folder) and try again.'
          : 'Error saving pending bill');
      setMessage(msg);
      setMessageType('error');
    } finally {
      setActionId(null);
    }
  };

  const handleCollect = async (id) => {
    if (!window.confirm('Mark this bill as collected? Amount will be added to cashier income.')) return;
    setActionId(id);
    try {
      await API.put(`/cashier/pending-bills/${id}/collect`);
      setMessage('Bill collected and added to cashier income!');
      setMessageType('success');
      refreshAll();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Error collecting bill');
      setMessageType('error');
    } finally {
      setActionId(null);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this pending bill?')) return;
    setActionId(id);
    try {
      await API.delete(`/cashier/pending-bills/${id}`);
      setMessage('Pending bill deleted');
      setMessageType('success');
      refreshAll();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Error deleting pending bill');
      setMessageType('error');
    } finally {
      setActionId(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Pending Bills</h1>
          <p className="subtitle">Unpaid room, restaurant & other bills — not counted in cash until collected</p>
        </div>
        <div className="header-actions">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="date-input" />
          <button className="btn btn-primary" onClick={() => {
            if (showForm) {
              setShowForm(false);
            } else {
              setForm(getEmptyPendingForm(date));
              setShowForm(true);
            }
          }}>
            {showForm ? 'Cancel' : '+ Add Pending Bill'}
          </button>
          <Link to="/cashier" className="btn btn-secondary">💵 Cashier</Link>
        </div>
      </div>

      {message && <div className={`alert alert-${messageType}`}>{message}</div>}

      {showForm && (
        <div className="card form-card">
          <h3>Add Pending Bill</h3>
          <form onSubmit={handleSubmit} className="form-grid">
            <div className="form-group">
              <label>Bill Date *</label>
              <input
                type="date"
                value={form.billDate}
                onChange={(e) => setForm({ ...form, billDate: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label>Bill Type *</label>
              <select value={form.billType} onChange={(e) => setForm({ ...form, billType: e.target.value })}>
                <option value="room">Room Bill</option>
                <option value="restaurant">Restaurant Bill</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="form-group">
              <label>Customer Name</label>
              <input
                value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                placeholder="e.g. Mr. Silva"
              />
            </div>
            <div className="form-group">
              <label>Amount (Rs.) *</label>
              <input
                type="number"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                required
                min="1"
                placeholder="Enter amount"
              />
            </div>
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label>Description *</label>
              <input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                required
                placeholder="e.g. Room 101 — unpaid balance"
              />
            </div>
            <div className="form-group">
              <label>Reference No. (optional)</label>
              <input
                value={form.reference}
                onChange={(e) => setForm({ ...form, reference: e.target.value })}
                placeholder="Bill / receipt number"
              />
            </div>
            <div className="form-group">
              <label>Note (optional)</label>
              <input
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                placeholder="e.g. Will pay tomorrow"
              />
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={actionId === 'save'}>
                {actionId === 'save' ? 'Saving...' : 'Save Pending Bill'}
              </button>
            </div>
          </form>
        </div>
      )}

      {loading && <div className="loading">Loading pending bills...</div>}

      {data && !loading && (
        <>
          <div className="stats-grid">
            <div className="stat-card" style={{ borderTopColor: '#e9c46a' }}>
              <span className="stat-icon">⏳</span>
              <div>
                <p className="stat-label">Pending ({data.pendingCount || 0})</p>
                <p className="stat-value">{formatRs(data.pendingTotal)}</p>
              </div>
            </div>
            <div className="stat-card income-card">
              <span className="stat-icon">✅</span>
              <div>
                <p className="stat-label">Collected Today ({data.collectedCount || 0})</p>
                <p className="stat-value">{formatRs(data.collectedTotal)}</p>
              </div>
            </div>
            <div className="stat-card" style={{ borderTopColor: '#1d3557' }}>
              <span className="stat-icon">📋</span>
              <div>
                <p className="stat-label">Total Bills ({data.count || 0})</p>
                <p className="stat-value">{formatRs(data.total)}</p>
              </div>
            </div>
          </div>

          <div className="card">
            <h3>Pending Bills — {date}</h3>
            <p className="breakdown-hint" style={{ marginBottom: '1rem' }}>
              Click Collect when payment is received — amount will be added to cashier income.
            </p>
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Type</th>
                  <th>Customer</th>
                  <th>Description</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {(!data.bills || data.bills.length === 0) ? (
                  <tr><td colSpan="8" className="empty-text">No bills for this date</td></tr>
                ) : data.bills.map((bill) => (
                  <tr key={bill._id} className={bill.status === 'pending' ? 'row-pending' : ''}>
                    <td>{new Date(bill.date).toLocaleDateString()}</td>
                    <td>{new Date(bill.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                    <td><span className="badge badge-pending">{BILL_TYPE_LABELS[bill.billType] || bill.billType}</span></td>
                    <td>{bill.customerName || '—'}</td>
                    <td>{bill.description}{bill.note ? <><br /><small>{bill.note}</small></> : null}</td>
                    <td className="text-green">{formatRs(bill.amount)}</td>
                    <td>
                      <span className={`badge ${bill.status === 'collected' ? 'badge-completed' : 'badge-pending'}`}>
                        {bill.status === 'collected' ? 'Collected' : 'Pending'}
                      </span>
                    </td>
                    <td>
                      {bill.status === 'pending' && (
                        <>
                          <button
                            className="btn btn-sm btn-primary"
                            style={{ marginRight: 6 }}
                            onClick={() => handleCollect(bill._id)}
                            disabled={actionId === bill._id}
                          >
                            {actionId === bill._id ? '...' : 'Collect'}
                          </button>
                          <button
                            className="btn btn-sm btn-danger"
                            onClick={() => handleDelete(bill._id)}
                            disabled={actionId === bill._id}
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="ledger-total-row">
                  <td colSpan="5"><strong>OUTSTANDING (PENDING)</strong></td>
                  <td className="text-green"><strong>{formatRs(data.pendingTotal)}</strong></td>
                  <td colSpan="2"></td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="card">
            <div className="ledger-header">
              <div>
                <h3>Pending Bills History</h3>
                <p className="breakdown-hint">Search all pending & collected bills by customer, description, reference or note</p>
              </div>
              <div className="ledger-filters">
                <button
                  type="button"
                  className={`filter-btn ${historyStatus === 'all' ? 'active' : ''}`}
                  onClick={() => setHistoryStatus('all')}
                >All</button>
                <button
                  type="button"
                  className={`filter-btn ${historyStatus === 'pending' ? 'active' : ''}`}
                  onClick={() => setHistoryStatus('pending')}
                >Pending</button>
                <button
                  type="button"
                  className={`filter-btn ${historyStatus === 'collected' ? 'active' : ''}`}
                  onClick={() => setHistoryStatus('collected')}
                >Collected</button>
              </div>
            </div>

            <div className="history-search-row">
              <input
                type="search"
                className="history-search-input"
                placeholder="Search customer, description, reference, note..."
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
              />
              {historySearch && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setHistorySearch('')}>
                  Clear
                </button>
              )}
            </div>

            {historyLoading ? (
              <div className="loading">Loading history...</div>
            ) : (
              <>
                <div className="stats-grid" style={{ marginBottom: '1rem' }}>
                  <div className="stat-card" style={{ borderTopColor: '#e9c46a' }}>
                    <div>
                      <p className="stat-label">Results — Pending</p>
                      <p className="stat-value">{formatRs(history?.pendingTotal)} ({history?.pendingCount || 0})</p>
                    </div>
                  </div>
                  <div className="stat-card income-card">
                    <div>
                      <p className="stat-label">Results — Collected</p>
                      <p className="stat-value">{formatRs(history?.collectedTotal)} ({history?.collectedCount || 0})</p>
                    </div>
                  </div>
                  <div className="stat-card" style={{ borderTopColor: '#1d3557' }}>
                    <div>
                      <p className="stat-label">Total Records</p>
                      <p className="stat-value">{history?.count || 0}</p>
                    </div>
                  </div>
                </div>

                <table className="table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Time</th>
                      <th>Type</th>
                      <th>Customer</th>
                      <th>Description</th>
                      <th>Reference</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th>Collected</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {(!history?.bills || history.bills.length === 0) ? (
                      <tr><td colSpan="10" className="empty-text">No bills found</td></tr>
                    ) : history.bills.map((bill) => (
                      <tr key={bill._id} className={bill.status === 'pending' ? 'row-pending' : ''}>
                        <td>{formatBillDate(bill.date)}</td>
                        <td>{formatBillTime(bill.date)}</td>
                        <td><span className="badge badge-pending">{BILL_TYPE_LABELS[bill.billType] || bill.billType}</span></td>
                        <td>{bill.customerName || '—'}</td>
                        <td>{bill.description}{bill.note ? <><br /><small>{bill.note}</small></> : null}</td>
                        <td>{bill.reference || '—'}</td>
                        <td className="text-green">{formatRs(bill.amount)}</td>
                        <td>
                          <span className={`badge ${bill.status === 'collected' ? 'badge-completed' : 'badge-pending'}`}>
                            {bill.status === 'collected' ? 'Collected' : 'Pending'}
                          </span>
                        </td>
                        <td>{bill.collectedAt ? formatBillDate(bill.collectedAt) : '—'}</td>
                        <td>
                          {bill.status === 'pending' && (
                            <>
                              <button
                                className="btn btn-sm btn-primary"
                                style={{ marginRight: 6 }}
                                onClick={() => handleCollect(bill._id)}
                                disabled={actionId === bill._id}
                              >
                                {actionId === bill._id ? '...' : 'Collect'}
                              </button>
                              <button
                                className="btn btn-sm btn-danger"
                                onClick={() => handleDelete(bill._id)}
                                disabled={actionId === bill._id}
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="ledger-total-row">
                      <td colSpan="6"><strong>TOTAL SHOWN</strong></td>
                      <td className="text-green"><strong>{formatRs(history?.total)}</strong></td>
                      <td colSpan="3"></td>
                    </tr>
                  </tfoot>
                </table>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
