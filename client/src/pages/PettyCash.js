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
const emptyExpenseForm = { amount: '', description: '', date: localDateStr() };
const emptyReturnForm = { amount: '', description: '', date: localDateStr() };

export default function PettyCash() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [summaryYear, setSummaryYear] = useState(now.getFullYear());
  const [data, setData] = useState(null);
  const [yearlySummary, setYearlySummary] = useState(null);
  const [activeForm, setActiveForm] = useState(null);
  const [fundForm, setFundForm] = useState(emptyFundForm);
  const [expenseForm, setExpenseForm] = useState(emptyExpenseForm);
  const [returnForm, setReturnForm] = useState(emptyReturnForm);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('success');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);

  const fetchData = useCallback(() => {
    setLoading(true);
    API.get(`/petty-cash/balance?month=${month}&year=${year}`)
      .then((res) => setData(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [month, year]);

  const fetchYearlySummary = useCallback(() => {
    API.get(`/petty-cash/yearly-summary?year=${summaryYear}`)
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
      const res = await API.post('/petty-cash/fund-in', {
        amount: Number(fundForm.amount),
        date: fundForm.date,
        description: fundForm.description,
      });
      showMessage(`Owner petty cash recorded! Current balance: ${formatRs(res.data.currentBalance)}`);
      setActiveForm(null);
      setFundForm({ ...emptyFundForm, date: localDateStr() });
      refreshAll();
    } catch (err) {
      showMessage(err.response?.data?.message || 'Error saving fund in', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExpense = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await API.post('/petty-cash/expense', {
        amount: Number(expenseForm.amount),
        date: expenseForm.date,
        description: expenseForm.description,
      });
      showMessage(`Expense recorded! Remaining petty cash: ${formatRs(res.data.currentBalance)}`);
      setActiveForm(null);
      setExpenseForm({ ...emptyExpenseForm, date: localDateStr() });
      refreshAll();
    } catch (err) {
      showMessage(err.response?.data?.message || 'Error saving expense', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReturn = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await API.post('/petty-cash/return', {
        amount: Number(returnForm.amount),
        date: returnForm.date,
        description: returnForm.description,
      });
      showMessage(`Returned to owner! Remaining petty cash: ${formatRs(res.data.currentBalance)}`);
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
      description: 'Petty cash returned to owner (close)',
      date: localDateStr(),
    });
    setActiveForm('return');
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this entry?')) return;
    try {
      const res = await API.delete(`/petty-cash/transactions/${id}`);
      showMessage(`Deleted. Current balance: ${formatRs(res.data.currentBalance)}`);
      refreshAll();
    } catch (err) {
      showMessage(err.response?.data?.message || 'Error deleting entry', 'error');
    }
  };

  const handleDownloadPdf = async () => {
    setPdfLoading(true);
    try {
      const res = await API.get(
        `/petty-cash/pdf?month=${month}&year=${year}&summaryYear=${summaryYear}`,
        { responseType: 'blob' }
      );
      const monthKey = `${year}-${String(month).padStart(2, '0')}`;
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `petty_cash_report_${monthKey}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      showMessage(err.response?.data?.message || 'Error generating PDF', 'error');
    } finally {
      setPdfLoading(false);
    }
  };

  const yearOptions = Array.from({ length: 6 }, (_, i) => new Date().getFullYear() - i);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Petty Cash</h1>
          <p className="subtitle">
            Separate from cashier — record owner funds, expenses, returns, and salary advances from petty cash
          </p>
        </div>
        <div className="header-actions">
          <button
            className="btn btn-primary"
            onClick={handleDownloadPdf}
            disabled={pdfLoading || loading}
          >
            {pdfLoading ? 'Generating...' : '📄 Download PDF Report'}
          </button>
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
                <p className="stat-label">Current Petty Cash Balance</p>
                <p className="stat-value">{formatRs(data.currentBalance)}</p>
              </div>
            </div>
            <div className="stat-card">
              <div>
                <p className="stat-label">Given by Owner ({MONTHS[month - 1]})</p>
                <p className="stat-value">{formatRs(data.totalGivenByOwner)}</p>
              </div>
            </div>
            <div className="stat-card" style={{ borderTopColor: '#e63946' }}>
              <div>
                <p className="stat-label">Expenses ({MONTHS[month - 1]})</p>
                <p className="stat-value">{formatRs(data.totalExpenses)}</p>
              </div>
            </div>
            <div className="stat-card" style={{ borderTopColor: '#6f42c1' }}>
              <div>
                <p className="stat-label">Salary Advances ({MONTHS[month - 1]})</p>
                <p className="stat-value">{formatRs(data.totalSalaryAdvances)}</p>
              </div>
            </div>
            <div className="stat-card">
              <div>
                <p className="stat-label">Returned to Owner ({MONTHS[month - 1]})</p>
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
                  + Cash from Owner
                </button>
                <button
                  className={`btn ${activeForm === 'expense' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setActiveForm(activeForm === 'expense' ? null : 'expense')}
                >
                  + Add Expense / Cost
                </button>
                <button
                  className={`btn ${activeForm === 'return' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setActiveForm(activeForm === 'return' ? null : 'return')}
                >
                  Return to Owner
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
                <h4>Cash from Owner</h4>
                <p className="breakdown-hint">When owner gives you petty cash to use</p>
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
                      placeholder="e.g. Monthly petty cash float"
                    />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Record Cash from Owner'}
                </button>
              </form>
            )}

            {activeForm === 'expense' && (
              <form onSubmit={handleExpense} className="form-card" style={{ marginBottom: 16 }}>
                <h4>Expense / Cost</h4>
                <p className="breakdown-hint">
                  Available petty cash: <strong>{formatRs(data.currentBalance)}</strong>
                </p>
                <div className="form-grid">
                  <div className="form-group">
                    <label>Amount (Rs.)</label>
                    <input
                      type="number"
                      value={expenseForm.amount}
                      onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                      required
                      min="1"
                      max={data.currentBalance || undefined}
                    />
                  </div>
                  <div className="form-group">
                    <label>Date</label>
                    <input
                      type="date"
                      value={expenseForm.date}
                      onChange={(e) => setExpenseForm({ ...expenseForm, date: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label>Description</label>
                    <input
                      value={expenseForm.description}
                      onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
                      placeholder="What was purchased or paid for?"
                      required
                    />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Record Expense'}
                </button>
              </form>
            )}

            {activeForm === 'return' && (
              <form onSubmit={handleReturn} className="form-card" style={{ marginBottom: 16 }}>
                <h4>Return to Owner</h4>
                <p className="breakdown-hint">
                  When closing petty cash, return remaining cash to owner. Available: <strong>{formatRs(data.currentBalance)}</strong>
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
                      placeholder="e.g. End of month return"
                    />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Return to Owner'}
                </button>
              </form>
            )}
          </div>

          <div className="card">
            <h3>Ledger — {MONTHS[month - 1]} {year}</h3>
            <p className="ledger-hint">Does not affect cashier balance</p>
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
                  <tr><td colSpan="6" className="empty-text">No petty cash entries this month</td></tr>
                ) : data.ledger.map((item) => (
                  <tr key={item.id}>
                    <td>{formatLocalDate(item.date)}</td>
                    <td>{item.label}</td>
                    <td>{item.description}</td>
                    <td className="text-green">{item.flow === 'in' ? formatRs(item.amount) : '—'}</td>
                    <td className="text-red">{item.flow === 'out' ? formatRs(item.amount) : '—'}</td>
                    <td>
                      {item.canDelete ? (
                        <button className="btn btn-sm btn-danger" onClick={() => handleDelete(item.id)}>Delete</button>
                      ) : (
                        <small className="breakdown-hint">From Salary</small>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card">
            <div className="page-header" style={{ marginBottom: 16 }}>
              <h3 style={{ margin: 0 }}>Monthly Summary — Owner Petty Cash Given</h3>
              <div className="form-group" style={{ margin: 0 }}>
                <select value={summaryYear} onChange={(e) => setSummaryYear(Number(e.target.value))}>
                  {yearOptions.map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
            </div>
            {yearlySummary && (
              <>
                <p className="breakdown-hint">
                  Total given by owner in {summaryYear}: <strong>{formatRs(yearlySummary.yearlyTotalGiven)}</strong>
                </p>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th>Given by Owner</th>
                      <th>Total Spent / Returned</th>
                      <th>Entries</th>
                    </tr>
                  </thead>
                  <tbody>
                    {yearlySummary.months.filter((m) => m.hasActivity).length === 0 ? (
                      <tr><td colSpan="4" className="empty-text">No petty cash activity in {summaryYear}</td></tr>
                    ) : yearlySummary.months.filter((m) => m.hasActivity).map((m) => (
                      <tr key={m.monthKey}>
                        <td><strong>{m.monthName}</strong></td>
                        <td className="text-green">{formatRs(m.totalGivenByOwner)}</td>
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
