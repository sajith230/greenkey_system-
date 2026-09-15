import { useState, useEffect, useCallback } from 'react';
import API from '../api';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function formatRs(n) {
  return `Rs. ${Number(n || 0).toLocaleString()}`;
}

function localDateStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatLocalDate(dateInput) {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).toLocaleDateString('en-LK');
}

const emptyFundForm = { amount: '', description: '', date: localDateStr() };
const emptyPaymentForm = { amount: '', description: '', date: localDateStr() };
const emptyReturnForm = { amount: '', description: '', date: localDateStr() };

export default function MadamCash() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [summaryYear, setSummaryYear] = useState(now.getFullYear());
  const [data, setData] = useState(null);
  const [yearlySummary, setYearlySummary] = useState(null);
  const [activeForm, setActiveForm] = useState(null);
  const [fundForm, setFundForm] = useState(emptyFundForm);
  const [paymentForm, setPaymentForm] = useState(emptyPaymentForm);
  const [returnForm, setReturnForm] = useState(emptyReturnForm);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('success');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchData = useCallback(() => {
    setLoading(true);
    API.get(`/madam-cash/balance?month=${month}&year=${year}`)
      .then((res) => setData(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [month, year]);

  const fetchYearlySummary = useCallback(() => {
    API.get(`/madam-cash/yearly-summary?year=${summaryYear}`)
      .then((res) => setYearlySummary(res.data))
      .catch(console.error);
  }, [summaryYear]);

  useEffect(() => { fetchData(); }, [fetchData]);
  useEffect(() => { fetchYearlySummary(); }, [fetchYearlySummary]);

  const showMessage = (text, type = 'success') => {
    setMessage(text);
    setMessageType(type);
  };

  const refreshAll = () => {
    fetchData();
    fetchYearlySummary();
  };

  const handleFundIn = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await API.post('/madam-cash/fund-in', {
        amount: Number(fundForm.amount),
        date: fundForm.date,
        description: fundForm.description,
      });
      showMessage(`Cash from madam recorded. Remaining balance: ${formatRs(res.data.currentBalance)}`);
      setActiveForm(null);
      setFundForm({ ...emptyFundForm, date: localDateStr() });
      refreshAll();
    } catch (err) {
      showMessage(err.response?.data?.message || 'Error saving cash from madam', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePayment = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await API.post('/madam-cash/payment', {
        amount: Number(paymentForm.amount),
        date: paymentForm.date,
        description: paymentForm.description,
      });
      showMessage(`Payment recorded (cashier reduced). Remaining balance: ${formatRs(res.data.currentBalance)}`);
      setActiveForm(null);
      setPaymentForm({ ...emptyPaymentForm, date: localDateStr() });
      refreshAll();
    } catch (err) {
      showMessage(err.response?.data?.message || 'Error saving payment', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReturn = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await API.post('/madam-cash/return', {
        amount: Number(returnForm.amount),
        date: returnForm.date,
        description: returnForm.description,
      });
      showMessage(`Returned to madam. Remaining balance: ${formatRs(res.data.currentBalance)}`);
      setActiveForm(null);
      setReturnForm({ ...emptyReturnForm, date: localDateStr() });
      refreshAll();
    } catch (err) {
      showMessage(err.response?.data?.message || 'Error returning cash', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReturnAll = () => {
    if (!data?.currentBalance) return;
    setReturnForm({
      amount: String(data.currentBalance),
      description: 'Madam cash returned (close)',
      date: localDateStr(),
    });
    setActiveForm('return');
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this entry? Payments will also be removed from cashier.')) return;
    try {
      const res = await API.delete(`/madam-cash/transactions/${id}`);
      showMessage(`Deleted. Remaining balance: ${formatRs(res.data.currentBalance)}`);
      refreshAll();
    } catch (err) {
      showMessage(err.response?.data?.message || 'Error deleting entry', 'error');
    }
  };

  const yearOptions = Array.from({ length: 6 }, (_, i) => new Date().getFullYear() - i);
  const currentBalance = Number(data?.currentBalance || 0);
  const fundAmount = Number(fundForm.amount) || 0;
  const paymentAmount = Number(paymentForm.amount) || 0;
  const returnAmount = Number(returnForm.amount) || 0;
  const afterFundBalance = currentBalance + fundAmount;
  const afterPaymentBalance = Math.max(0, currentBalance - paymentAmount);
  const afterReturnBalance = Math.max(0, currentBalance - returnAmount);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Madam Cash</h1>
          <p className="subtitle">
            Record cash given by madam here. Payments from this cash reduce the cashier balance.
          </p>
        </div>
      </div>

      {message && (
        <div className={`alert alert-${messageType}`} onClick={() => setMessage('')}>{message}</div>
      )}

      <div className="card filter-bar">
        <div className="form-group">
          <label>Month</label>
          <select value={month} onChange={(e) => setMonth(Number(e.target.value))}>
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label>Year</label>
          <select value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {yearOptions.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="card"><p className="empty-text">Loading...</p></div>
      ) : data && (
        <>
          <div className="stats-grid">
            <div className="stat-card income-card">
              <div>
                <p className="stat-label">Remaining Balance</p>
                <p className="stat-value">{formatRs(data.currentBalance)}</p>
              </div>
            </div>
            <div className="stat-card">
              <div>
                <p className="stat-label">Given by Madam ({MONTHS[month - 1]})</p>
                <p className="stat-value">{formatRs(data.totalGivenByMadam)}</p>
              </div>
            </div>
            <div className="stat-card" style={{ borderTopColor: '#e63946' }}>
              <div>
                <p className="stat-label">Payments ({MONTHS[month - 1]})</p>
                <p className="stat-value">{formatRs(data.totalPayments)}</p>
              </div>
            </div>
            <div className="stat-card">
              <div>
                <p className="stat-label">Returned to Madam ({MONTHS[month - 1]})</p>
                <p className="stat-value">{formatRs(data.totalReturned)}</p>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="page-header" style={{ marginBottom: 16 }}>
              <h3 style={{ margin: 0 }}>Actions</h3>
              <div className="header-actions">
                <button
                  className={`btn ${activeForm === 'fund' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setActiveForm(activeForm === 'fund' ? null : 'fund')}
                >
                  + Cash from Madam
                </button>
                <button
                  className={`btn ${activeForm === 'payment' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setActiveForm(activeForm === 'payment' ? null : 'payment')}
                >
                  + Make Payment
                </button>
                <button
                  className={`btn ${activeForm === 'return' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setActiveForm(activeForm === 'return' ? null : 'return')}
                >
                  Return to Madam
                </button>
                {data.currentBalance > 0 && (
                  <button className="btn btn-danger btn-sm" onClick={handleReturnAll}>
                    Close & Return All ({formatRs(data.currentBalance)})
                  </button>
                )}
              </div>
            </div>

            {activeForm === 'fund' && (
              <form onSubmit={handleFundIn} className="form-card" style={{ marginBottom: 16 }}>
                <h4>Cash from Madam</h4>
                <p className="breakdown-hint">
                  Current remaining: <strong>{formatRs(currentBalance)}</strong>
                  {fundAmount > 0 && (
                    <> — after this: <strong className="text-green">{formatRs(afterFundBalance)}</strong></>
                  )}
                </p>
                <div className="form-grid">
                  <div className="form-group">
                    <label>Amount (Rs.)</label>
                    <input
                      type="number"
                      value={fundForm.amount}
                      onChange={(e) => setFundForm({ ...fundForm, amount: e.target.value })}
                      required
                      min="1"
                    />
                  </div>
                  <div className="form-group">
                    <label>Date</label>
                    <input
                      type="date"
                      value={fundForm.date}
                      onChange={(e) => setFundForm({ ...fundForm, date: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label>Note (optional)</label>
                    <input
                      value={fundForm.description}
                      onChange={(e) => setFundForm({ ...fundForm, description: e.target.value })}
                      placeholder="e.g. Madam gave cash for today"
                    />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Record Cash from Madam'}
                </button>
              </form>
            )}

            {activeForm === 'payment' && (
              <form onSubmit={handlePayment} className="form-card" style={{ marginBottom: 16 }}>
                <h4>Make Payment</h4>
                <p className="breakdown-hint">
                  Current remaining: <strong>{formatRs(currentBalance)}</strong>
                  {paymentAmount > 0 && (
                    <> — after payment: <strong className="text-red">{formatRs(afterPaymentBalance)}</strong></>
                  )}
                  {' '}(also reduces cashier)
                </p>
                <div className="form-grid">
                  <div className="form-group">
                    <label>Amount (Rs.)</label>
                    <input
                      type="number"
                      value={paymentForm.amount}
                      onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                      required
                      min="1"
                      max={data.currentBalance || undefined}
                    />
                  </div>
                  <div className="form-group">
                    <label>Date</label>
                    <input
                      type="date"
                      value={paymentForm.date}
                      onChange={(e) => setPaymentForm({ ...paymentForm, date: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label>Description</label>
                    <input
                      value={paymentForm.description}
                      onChange={(e) => setPaymentForm({ ...paymentForm, description: e.target.value })}
                      placeholder="What was paid for?"
                      required
                    />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Record Payment'}
                </button>
              </form>
            )}

            {activeForm === 'return' && (
              <form onSubmit={handleReturn} className="form-card" style={{ marginBottom: 16 }}>
                <h4>Return to Madam</h4>
                <p className="breakdown-hint">
                  Current remaining: <strong>{formatRs(currentBalance)}</strong>
                  {returnAmount > 0 && (
                    <> — after return: <strong className="text-red">{formatRs(afterReturnBalance)}</strong></>
                  )}
                </p>
                <div className="form-grid">
                  <div className="form-group">
                    <label>Amount (Rs.)</label>
                    <input
                      type="number"
                      value={returnForm.amount}
                      onChange={(e) => setReturnForm({ ...returnForm, amount: e.target.value })}
                      required
                      min="1"
                      max={data.currentBalance || undefined}
                    />
                  </div>
                  <div className="form-group">
                    <label>Date</label>
                    <input
                      type="date"
                      value={returnForm.date}
                      onChange={(e) => setReturnForm({ ...returnForm, date: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label>Note (optional)</label>
                    <input
                      value={returnForm.description}
                      onChange={(e) => setReturnForm({ ...returnForm, description: e.target.value })}
                      placeholder="e.g. End of day return"
                    />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Return to Madam'}
                </button>
              </form>
            )}
          </div>

          <div className="card">
            <h3>Ledger — {MONTHS[month - 1]} {year}</h3>
            <p className="ledger-hint">Cash from madam does not affect cashier. Payments reduce cashier.</p>
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Description</th>
                  <th>In</th>
                  <th>Out</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.ledger.length === 0 ? (
                  <tr><td colSpan="6" className="empty-text">No madam cash entries this month</td></tr>
                ) : data.ledger.map((item) => (
                  <tr key={item.id}>
                    <td>{formatLocalDate(item.date)}</td>
                    <td>{item.label}</td>
                    <td>{item.description}</td>
                    <td className="text-green">{item.flow === 'in' ? formatRs(item.amount) : '—'}</td>
                    <td className="text-red">{item.flow === 'out' ? formatRs(item.amount) : '—'}</td>
                    <td>
                      <button className="btn btn-sm btn-danger" onClick={() => handleDelete(item.id)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card">
            <div className="page-header" style={{ marginBottom: 16 }}>
              <h3 style={{ margin: 0 }}>Monthly Summary — Madam Cash Given</h3>
              <div className="form-group" style={{ margin: 0 }}>
                <select value={summaryYear} onChange={(e) => setSummaryYear(Number(e.target.value))}>
                  {yearOptions.map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
            </div>
            {yearlySummary && (
              <>
                <p className="breakdown-hint">
                  Total given by madam in {summaryYear}: <strong>{formatRs(yearlySummary.yearlyTotalGiven)}</strong>
                </p>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th>Given by Madam</th>
                      <th>Total Paid / Returned</th>
                      <th>Entries</th>
                    </tr>
                  </thead>
                  <tbody>
                    {yearlySummary.months.filter((m) => m.hasActivity).length === 0 ? (
                      <tr><td colSpan="4" className="empty-text">No madam cash activity in {summaryYear}</td></tr>
                    ) : yearlySummary.months.filter((m) => m.hasActivity).map((m) => (
                      <tr key={m.monthKey}>
                        <td><strong>{m.monthName}</strong></td>
                        <td className="text-green">{formatRs(m.totalGivenByMadam)}</td>
                        <td className="text-red">{formatRs(m.totalSpent)}</td>
                        <td>{m.transactionCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
