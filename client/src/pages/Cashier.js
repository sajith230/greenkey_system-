import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import API from '../api';

function formatRs(n) {
  return `Rs. ${Number(n || 0).toLocaleString()}`;
}

const ENTRY_TYPES = {
  room_bill: { label: 'Room Bill', icon: '🛏️', type: 'income', category: 'room_bill', flow: 'in' },
  restaurant_bill: { label: 'Restaurant Bill', icon: '🍽️', type: 'income', category: 'restaurant_bill', flow: 'in' },
  daily_cost: { label: 'Daily Cost', icon: '📤', type: 'expense', category: 'daily_cost', flow: 'out' },
  bank_deposit: { label: 'Bank Deposit', icon: '🏦', type: 'bank_deposit', category: 'bank_deposit', flow: 'out' },
};

const emptyForm = { amount: '', description: '', reference: '', paymentMethod: 'cash', entryDate: '' };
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

export default function Cashier() {
  const [balance, setBalance] = useState(null);
  const [activeEntry, setActiveEntry] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('success');
  const [loading, setLoading] = useState(true);
  const [ledgerFilter, setLedgerFilter] = useState('all');
  const [openingAmount, setOpeningAmount] = useState('');
  const [showOpeningForm, setShowOpeningForm] = useState(false);
  const [savingOpening, setSavingOpening] = useState(false);
  const [showPendingForm, setShowPendingForm] = useState(false);
  const [pendingForm, setPendingForm] = useState(getEmptyPendingForm());
  const [pendingAction, setPendingAction] = useState(null);

  const fetchBalance = useCallback(() => {
    setLoading(true);
    API.get(`/cashier/balance?date=${date}`)
      .then((res) => setBalance(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [date]);

  useEffect(() => { fetchBalance(); }, [fetchBalance]);

  const openForm = (key) => {
    setActiveEntry(key);
    setForm({ ...emptyForm, entryDate: date });
    setMessage('');
    setMessageType('success');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const entry = ENTRY_TYPES[activeEntry];
    const txDate = activeEntry === 'bank_deposit' ? form.entryDate : date;
    try {
      if (activeEntry === 'bank_deposit') {
        await API.post('/cashier/bank-deposit', {
          amount: Number(form.amount),
          description: form.description,
          reference: form.reference,
          date: txDate,
        });
      } else {
        await API.post('/cashier/transactions', {
          type: entry.type,
          category: entry.category,
          amount: Number(form.amount),
          description: form.description,
          reference: form.reference,
          paymentMethod: form.paymentMethod,
          date: txDate,
        });
      }
      setMessage(
        activeEntry === 'bank_deposit'
          ? 'Bank deposit recorded — cashier balance reduced & bank account increased!'
          : `${entry.label} recorded successfully!`
      );
      setMessageType('success');
      setActiveEntry(null);
      setForm(emptyForm);
      if (activeEntry === 'bank_deposit' && txDate !== date) {
        setDate(txDate);
      } else {
        fetchBalance();
      }
    } catch (err) {
      setMessage(err.response?.data?.message || 'Error saving entry');
      setMessageType('error');
    }
  };

  const handleDeleteLedgerItem = async (item) => {
    const confirmMsg = item.deleteType === 'advance'
      ? 'Delete this salary advance? Cashier entry will be removed too.'
      : item.deleteType === 'payment'
        ? 'Delete this salary payment? Cashier entry will be removed and salary can be paid again.'
        : 'Delete this entry?';
    if (!window.confirm(confirmMsg)) return;
    try {
      await API.delete(`/cashier/transactions/${item.id}`);
      setMessage('Entry deleted successfully');
      setMessageType('success');
      fetchBalance();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Error deleting entry');
      setMessageType('error');
    }
  };

  const handlePendingSubmit = async (e) => {
    e.preventDefault();
    setPendingAction('save');
    try {
      await API.post('/cashier/pending-bills', {
        billType: pendingForm.billType,
        customerName: pendingForm.customerName,
        description: pendingForm.description,
        amount: Number(pendingForm.amount),
        reference: pendingForm.reference,
        note: pendingForm.note,
        date: pendingForm.billDate,
      });
      setMessage('Pending bill recorded — not counted in cash until collected');
      setMessageType('success');
      setShowPendingForm(false);
      setPendingForm(getEmptyPendingForm(date));
      if (pendingForm.billDate !== date) {
        setDate(pendingForm.billDate);
      } else {
        fetchBalance();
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
      setPendingAction(null);
    }
  };

  const handleCollectPending = async (id) => {
    if (!window.confirm('Mark this bill as collected? Amount will be added to today\'s cashier income.')) return;
    setPendingAction(id);
    try {
      await API.put(`/cashier/pending-bills/${id}/collect`);
      setMessage('Bill collected and added to cashier income!');
      setMessageType('success');
      fetchBalance();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Error collecting bill');
      setMessageType('error');
    } finally {
      setPendingAction(null);
    }
  };

  const handleDeletePending = async (id) => {
    if (!window.confirm('Delete this pending bill?')) return;
    setPendingAction(id);
    try {
      await API.delete(`/cashier/pending-bills/${id}`);
      setMessage('Pending bill deleted');
      setMessageType('success');
      fetchBalance();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Error deleting pending bill');
      setMessageType('error');
    } finally {
      setPendingAction(null);
    }
  };

  const saveOpeningBalance = async (amount) => {
    if (!amount && amount !== 0) return;
    setSavingOpening(true);
    try {
      await API.post('/cashier/opening-balance', {
        date,
        amount: Number(amount),
        description: 'Cash in drawer at start of day',
      });
      setMessage('Opening balance saved!');
      setMessageType('success');
      setShowOpeningForm(false);
      setOpeningAmount('');
      fetchBalance();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Error saving opening balance');
      setMessageType('error');
    } finally {
      setSavingOpening(false);
    }
  };

  const handleOpeningSubmit = (e) => {
    e.preventDefault();
    saveOpeningBalance(openingAmount);
  };

  const breakdown = balance?.breakdown || {};
  const pendingBills = balance?.pendingBills || { bills: [], pending: [], pendingCount: 0, pendingTotal: 0 };
  const filteredLedger = (balance?.ledger || []).filter((item) => {
    if (ledgerFilter === 'all') return true;
    return item.source === ledgerFilter;
  });

  const isToday = date === new Date().toISOString().split('T')[0];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Daily Cashier</h1>
          <p className="subtitle">Room bills, restaurant bills, daily costs & bank deposits — system + manual</p>
        </div>
        <div className="header-actions">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="date-input" />
          <Link to={`/reports?date=${date}`} className="btn btn-secondary">📋 Daily Report</Link>
        </div>
      </div>

      {message && <div className={`alert alert-${messageType}`}>{message}</div>}

      {balance && !loading && (
        <div className={`card opening-balance-card ${balance.hasOpeningBalance ? 'set' : 'unset'}`}>
          <div className="opening-balance-header">
            <div>
              <h3>🌅 Start of Day — Opening Cash</h3>
              <p className="breakdown-hint">Cash already in the drawer when the day starts</p>
            </div>
            {balance.hasOpeningBalance ? (
              <div className="opening-balance-value">
                <span>Opening Balance</span>
                <strong>{formatRs(balance.openingBalance)}</strong>
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  onClick={() => {
                    setOpeningAmount(String(balance.openingBalance));
                    setShowOpeningForm(true);
                  }}
                >
                  Edit
                </button>
              </div>
            ) : (
              <span className="badge badge-pending">Not set yet</span>
            )}
          </div>

          {(showOpeningForm || !balance.hasOpeningBalance) && (
            <form onSubmit={handleOpeningSubmit} className="opening-balance-form">
              <div className="form-group">
                <label>Opening Cash Amount (Rs.) *</label>
                <input
                  type="number"
                  value={openingAmount}
                  onChange={(e) => setOpeningAmount(e.target.value)}
                  required
                  min="0"
                  placeholder="e.g. 5000"
                />
              </div>
              <div className="opening-balance-actions">
                {balance.previousDayClosing > 0 && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setOpeningAmount(String(balance.previousDayClosing));
                    }}
                  >
                    Use yesterday's closing ({formatRs(balance.previousDayClosing)})
                  </button>
                )}
                <button type="submit" className="btn btn-primary" disabled={savingOpening}>
                  {savingOpening ? 'Saving...' : balance.hasOpeningBalance ? 'Update Opening Balance' : 'Set Opening Balance'}
                </button>
                {balance.hasOpeningBalance && showOpeningForm && (
                  <button type="button" className="btn btn-secondary" onClick={() => setShowOpeningForm(false)}>Cancel</button>
                )}
              </div>
            </form>
          )}
        </div>
      )}

      <div className="cashier-actions">
        {Object.entries(ENTRY_TYPES).map(([key, entry]) => (
          <button
            key={key}
            className={`cashier-action-btn ${activeEntry === key ? 'active' : ''}`}
            onClick={() => openForm(key)}
          >
            <span>{entry.icon}</span>
            <span>+ {entry.label}</span>
          </button>
        ))}
        <button
          className={`cashier-action-btn ${showPendingForm ? 'active' : ''}`}
          onClick={() => {
            setShowPendingForm(!showPendingForm);
            setActiveEntry(null);
            setPendingForm(getEmptyPendingForm(date));
            setMessage('');
          }}
        >
          <span>⏳</span>
          <span>+ Pending Bill</span>
        </button>
      </div>

      {showPendingForm && (
        <div className="card form-card">
          <h3>Add Pending Bill</h3>
          <p className="breakdown-hint" style={{ marginBottom: '1rem' }}>
            Record unpaid bills here — they will not affect cash balance until you collect payment.
          </p>
          <form onSubmit={handlePendingSubmit} className="form-grid">
            <div className="form-group">
              <label>Bill Date *</label>
              <input
                type="date"
                value={pendingForm.billDate}
                onChange={(e) => setPendingForm({ ...pendingForm, billDate: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label>Bill Type *</label>
              <select value={pendingForm.billType} onChange={(e) => setPendingForm({ ...pendingForm, billType: e.target.value })}>
                <option value="room">Room Bill</option>
                <option value="restaurant">Restaurant Bill</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="form-group">
              <label>Customer Name</label>
              <input
                value={pendingForm.customerName}
                onChange={(e) => setPendingForm({ ...pendingForm, customerName: e.target.value })}
                placeholder="e.g. Mr. Silva"
              />
            </div>
            <div className="form-group">
              <label>Amount (Rs.) *</label>
              <input
                type="number"
                value={pendingForm.amount}
                onChange={(e) => setPendingForm({ ...pendingForm, amount: e.target.value })}
                required
                min="1"
                placeholder="Enter amount"
              />
            </div>
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label>Description *</label>
              <input
                value={pendingForm.description}
                onChange={(e) => setPendingForm({ ...pendingForm, description: e.target.value })}
                required
                placeholder="e.g. Room 101 — 2 nights, unpaid"
              />
            </div>
            <div className="form-group">
              <label>Reference No. (optional)</label>
              <input
                value={pendingForm.reference}
                onChange={(e) => setPendingForm({ ...pendingForm, reference: e.target.value })}
                placeholder="Bill / receipt number"
              />
            </div>
            <div className="form-group">
              <label>Note (optional)</label>
              <input
                value={pendingForm.note}
                onChange={(e) => setPendingForm({ ...pendingForm, note: e.target.value })}
                placeholder="e.g. Will pay tomorrow"
              />
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={pendingAction === 'save'}>
                {pendingAction === 'save' ? 'Saving...' : 'Save Pending Bill'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setShowPendingForm(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {activeEntry && (
        <div className="card form-card">
          <h3>Add {ENTRY_TYPES[activeEntry].label}</h3>
          <form onSubmit={handleSubmit} className="form-grid">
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
            {activeEntry === 'bank_deposit' ? (
              <div className="form-group">
                <label>Deposit Date *</label>
                <input
                  type="date"
                  value={form.entryDate}
                  onChange={(e) => setForm({ ...form, entryDate: e.target.value })}
                  required
                />
              </div>
            ) : (
              <div className="form-group">
                <label>Payment Method</label>
                <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}>
                  <option value="cash">Cash</option>
                  <option value="card">Card</option>
                  <option value="bank">Bank</option>
                </select>
              </div>
            )}
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label>Description *</label>
              <input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                required
                placeholder={
                  activeEntry === 'room_bill' ? 'e.g. Room 101 - Mr. Silva' :
                  activeEntry === 'restaurant_bill' ? 'e.g. Lunch bill Table 3' :
                  activeEntry === 'daily_cost' ? 'e.g. Vegetables, electricity, supplies' :
                  'e.g. Deposit to Commercial Bank'
                }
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
            <div className="form-actions">
              <button type="submit" className="btn btn-primary">Save Entry</button>
              <button type="button" className="btn btn-secondary" onClick={() => setActiveEntry(null)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {loading && <div className="loading">Loading cashier data...</div>}

      {balance && !loading && (
        <>
          <div className="stats-grid">
            <div className="stat-card" style={{ borderTopColor: '#f4a261' }}>
              <span className="stat-icon">🌅</span>
              <div>
                <p className="stat-label">Opening Cash</p>
                <p className="stat-value">{formatRs(balance.openingBalance)}</p>
              </div>
            </div>
            <div className="stat-card income-card">
              <span className="stat-icon">🛏️</span>
              <div>
                <p className="stat-label">Room Bills ({balance.counts?.roomBills || 0})</p>
                <p className="stat-value">{formatRs(balance.roomIncome)}</p>
              </div>
            </div>
            <div className="stat-card income-card">
              <span className="stat-icon">🍽️</span>
              <div>
                <p className="stat-label">Restaurant Bills ({balance.counts?.restaurantBills || 0})</p>
                <p className="stat-value">{formatRs(balance.restaurantIncome)}</p>
              </div>
            </div>
            <div className="stat-card" style={{ borderTopColor: '#e63946' }}>
              <span className="stat-icon">📤</span>
              <div>
                <p className="stat-label">Daily Costs ({balance.counts?.dailyCosts || 0})</p>
                <p className="stat-value">{formatRs(balance.dailyCost)}</p>
              </div>
            </div>
            <div className="stat-card" style={{ borderTopColor: '#c1121f' }}>
              <span className="stat-icon">💸</span>
              <div>
                <p className="stat-label">Salary Advances ({balance.counts?.salaryAdvances || 0})</p>
                <p className="stat-value">{formatRs(balance.salaryAdvance)}</p>
              </div>
            </div>
            <div className="stat-card" style={{ borderTopColor: '#9d4edd' }}>
              <span className="stat-icon">🧾</span>
              <div>
                <p className="stat-label">Salary Paid ({balance.counts?.salaryPayments || 0})</p>
                <p className="stat-value">{formatRs(balance.salaryPayment)}</p>
              </div>
            </div>
            <div className="stat-card" style={{ borderTopColor: '#1d3557' }}>
              <span className="stat-icon">🏦</span>
              <div>
                <p className="stat-label">Bank Deposits ({balance.counts?.bankDeposits || 0})</p>
                <p className="stat-value">{formatRs(balance.bankDeposit)}</p>
              </div>
            </div>
            <div className="stat-card" style={{ borderTopColor: '#e9c46a' }}>
              <span className="stat-icon">⏳</span>
              <div>
                <p className="stat-label">Pending Bills ({pendingBills.pendingCount || 0})</p>
                <p className="stat-value">{formatRs(pendingBills.pendingTotal)}</p>
              </div>
            </div>
          </div>

          <div className="grid-2">
            <div className="card breakdown-card breakdown-system">
              <h3>🖥️ System (Auto from Rooms & Restaurant)</h3>
              <p className="breakdown-hint">Restaurant bills are recorded automatically when orders are completed. Room bills are entered manually on this page.</p>
              <div className="breakdown-rows">
                <div className="breakdown-row">
                  <span>Restaurant Bills</span>
                  <strong>{formatRs(breakdown.systemRestaurantIncome)}</strong>
                </div>
                <div className="breakdown-row total">
                  <span>System Total IN</span>
                  <strong>{formatRs(breakdown.systemRestaurantIncome || 0)}</strong>
                </div>
              </div>
            </div>
            <div className="card breakdown-card breakdown-manual">
              <h3>💵 Cashier (Manual Entries)</h3>
              <p className="breakdown-hint">Bills, costs & deposits entered manually by cashier above</p>
              <div className="breakdown-rows">
                <div className="breakdown-row">
                  <span>Room Bills</span>
                  <strong>{formatRs(breakdown.manualRoomIncome)}</strong>
                </div>
                <div className="breakdown-row">
                  <span>Restaurant Bills</span>
                  <strong>{formatRs(breakdown.manualRestaurantIncome)}</strong>
                </div>
                <div className="breakdown-row">
                  <span>Other Income</span>
                  <strong>{formatRs(balance.otherIncome)}</strong>
                </div>
                <div className="breakdown-row out">
                  <span>Daily Costs</span>
                  <strong>{formatRs(balance.dailyCost)}</strong>
                </div>
                <div className="breakdown-row out">
                  <span>Salary Advances</span>
                  <strong>{formatRs(balance.salaryAdvance)}</strong>
                </div>
                <div className="breakdown-row out">
                  <span>Salary Payments</span>
                  <strong>{formatRs(balance.salaryPayment)}</strong>
                </div>
                <div className="breakdown-row out">
                  <span>Bank Deposits</span>
                  <strong>{formatRs(balance.bankDeposit)}</strong>
                </div>
              </div>
            </div>
          </div>

          <div className="balance-banner">
            <div>
              <p>Opening Cash</p>
              <h2>{formatRs(balance.openingBalance)}</h2>
              <small>Cash in drawer at start</small>
            </div>
            <div>
              <p>Today's Income</p>
              <h2>{formatRs(balance.dayCashIn)}</h2>
              <small>Rooms + Restaurant + Other</small>
            </div>
            <div>
              <p>Total Cash OUT</p>
              <h2>{formatRs(balance.totalCashOut)}</h2>
              <small>Costs + Salary + Deposits</small>
            </div>
            <div className="balance-final">
              <p>{isToday ? "Today's" : 'Daily'} Closing Balance</p>
              <h2>{formatRs(balance.cashBalance)}</h2>
              <small>Opening + Income − Expenses</small>
            </div>
          </div>

          <div className="card">
            <h3>Pending Bills — Not Yet Collected ({pendingBills.pendingCount || 0}) — Total {formatRs(pendingBills.pendingTotal)}</h3>
            <p className="breakdown-hint" style={{ marginBottom: '1rem' }}>
              Unpaid bills recorded today. Click Collect when payment is received — it will be added to cashier income.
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
                {(!pendingBills.bills || pendingBills.bills.length === 0) ? (
                  <tr><td colSpan="8" className="empty-text">No pending bills for this date</td></tr>
                ) : pendingBills.bills.map((bill) => (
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
                            onClick={() => handleCollectPending(bill._id)}
                            disabled={pendingAction === bill._id}
                          >
                            {pendingAction === bill._id ? '...' : 'Collect'}
                          </button>
                          <button
                            className="btn btn-sm btn-danger"
                            onClick={() => handleDeletePending(bill._id)}
                            disabled={pendingAction === bill._id}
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
                  <td className="text-green"><strong>{formatRs(pendingBills.pendingTotal)}</strong></td>
                  <td colSpan="2"></td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="card">
            <div className="ledger-header">
              <div>
                <h3>Full Cashier Ledger — {date}</h3>
                <p className="ledger-hint">All room bills, restaurant bills, costs & bank deposits (system + manual)</p>
              </div>
              <div className="ledger-filters">
                <button
                  className={`filter-btn ${ledgerFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setLedgerFilter('all')}
                >All</button>
                <button
                  className={`filter-btn ${ledgerFilter === 'system' ? 'active' : ''}`}
                  onClick={() => setLedgerFilter('system')}
                >System</button>
                <button
                  className={`filter-btn ${ledgerFilter === 'salary' ? 'active' : ''}`}
                  onClick={() => setLedgerFilter('salary')}
                >Salary</button>
                <button
                  className={`filter-btn ${ledgerFilter === 'manual' ? 'active' : ''}`}
                  onClick={() => setLedgerFilter('manual')}
                >Cashier</button>
              </div>
            </div>
            <table className="table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Type</th>
                  <th>Description</th>
                  <th>Payment</th>
                  <th>IN</th>
                  <th>OUT</th>
                  <th>Source</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredLedger.length === 0 ? (
                  <tr><td colSpan="8" className="empty-text">No entries for this date. Add room bill, restaurant bill, cost or bank deposit above.</td></tr>
                ) : filteredLedger.map((item) => (
                  <tr key={item.id}>
                    <td>{new Date(item.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                    <td><span className={`badge badge-${item.category}`}>{item.label}</span></td>
                    <td>{item.description}</td>
                    <td>{item.paymentMethod || 'cash'}</td>
                    <td className="text-green">{item.flow === 'in' ? formatRs(item.amount) : '-'}</td>
                    <td className="text-red">{item.flow === 'out' ? formatRs(item.amount) : '-'}</td>
                    <td><span className={`badge ${item.source === 'system' ? 'badge-completed' : item.source === 'salary' ? 'badge-pending' : 'badge-pending'}`}>{item.source === 'system' ? 'System' : item.source === 'salary' ? 'Salary' : 'Cashier'}</span></td>
                    <td className="action-cell">
                      {item.canDelete ? (
                        <button className="btn btn-sm btn-danger" onClick={() => handleDeleteLedgerItem(item)}>Delete</button>
                      ) : (
                        <span className="empty-text">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="ledger-total-row">
                  <td colSpan="4"><strong>TOTAL</strong></td>
                  <td className="text-green"><strong>{formatRs(balance.totalCashIn)}</strong></td>
                  <td className="text-red"><strong>{formatRs(balance.totalCashOut)}</strong></td>
                  <td colSpan="2" className="balance-final-cell"><strong>Balance: {formatRs(balance.cashBalance)}</strong></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
