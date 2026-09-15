import { useState, useEffect, useCallback, Fragment } from 'react';
import API from '../api';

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

function formatPaidBy(paidBy) {
  if (paidBy === 'owner') return 'Owner';
  if (paidBy === 'petty_cash') return 'Petty Cash';
  return 'Cashier';
}

const emptyLoanForm = { employee: '', amount: '', note: '', date: localDateStr(), paidBy: 'cashier' };
const emptyRepayForm = { amount: '', note: '', date: localDateStr() };

export default function Loans() {
  const [employees, setEmployees] = useState([]);
  const [data, setData] = useState(null);
  const [statusFilter, setStatusFilter] = useState('active');
  const [showLoanForm, setShowLoanForm] = useState(false);
  const [loanForm, setLoanForm] = useState(emptyLoanForm);
  const [repayLoanId, setRepayLoanId] = useState(null);
  const [repayForm, setRepayForm] = useState(emptyRepayForm);
  const [expandedId, setExpandedId] = useState(null);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('success');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchLoans = useCallback(() => {
    setLoading(true);
    const q = statusFilter === 'all' ? '' : `?status=${statusFilter}`;
    API.get(`/loans${q}`)
      .then((res) => setData(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [statusFilter]);

  useEffect(() => {
    API.get('/employees').then((res) => setEmployees(res.data.filter((e) => e.isActive !== false)));
  }, []);

  useEffect(() => { fetchLoans(); }, [fetchLoans]);

  const showMsg = (text, type = 'success') => {
    setMessage(text);
    setMessageType(type);
  };

  const handleGiveLoan = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await API.post('/loans', {
        employee: loanForm.employee,
        amount: Number(loanForm.amount),
        note: loanForm.note,
        date: loanForm.date,
        paidBy: loanForm.paidBy,
      });
      const name = res.data.loan?.employee?.name || 'employee';
      let cashMsg = 'Paid by owner — cashier not affected.';
      if (res.data.paidBy === 'cashier') cashMsg = `${formatRs(res.data.cashierDeducted)} deducted from cashier.`;
      else if (res.data.paidBy === 'petty_cash') cashMsg = `${formatRs(res.data.pettyCashDeducted)} deducted from petty cash.`;
      showMsg(`Company loan given to ${name}. ${cashMsg} Remaining: ${formatRs(res.data.loan.remainingBalance)}`);
      setShowLoanForm(false);
      setLoanForm({ ...emptyLoanForm, date: localDateStr() });
      fetchLoans();
    } catch (err) {
      showMsg(err.response?.data?.message || 'Error giving loan', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRepay = async (e) => {
    e.preventDefault();
    if (!repayLoanId) return;
    setSaving(true);
    try {
      const res = await API.post(`/loans/${repayLoanId}/repay`, {
        amount: Number(repayForm.amount),
        note: repayForm.note,
        date: repayForm.date,
      });
      showMsg(`Cash repayment recorded. Remaining loan: ${formatRs(res.data.remainingBalance)}. ${formatRs(res.data.cashierAdded)} added to cashier.`);
      setRepayLoanId(null);
      setRepayForm({ ...emptyRepayForm, date: localDateStr() });
      fetchLoans();
    } catch (err) {
      showMsg(err.response?.data?.message || 'Error recording repayment', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLoan = async (id) => {
    if (!window.confirm('Delete this loan? Linked cash entry will be removed.')) return;
    try {
      await API.delete(`/loans/${id}`);
      showMsg('Loan deleted');
      fetchLoans();
    } catch (err) {
      showMsg(err.response?.data?.message || 'Error deleting loan', 'error');
    }
  };

  const handleDeletePayment = async (paymentId) => {
    if (!window.confirm('Delete this cash repayment? Loan balance will be restored.')) return;
    try {
      const res = await API.delete(`/loans/payments/${paymentId}`);
      showMsg(res.data.message || 'Repayment deleted');
      fetchLoans();
    } catch (err) {
      showMsg(err.response?.data?.message || 'Error deleting repayment', 'error');
    }
  };

  const loans = data?.loans || [];
  const totals = data?.totals;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Company Loans</h1>
          <p className="subtitle">Give loans to employees and track remaining balance — repay via salary or cash</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowLoanForm(!showLoanForm)}>
          {showLoanForm ? 'Cancel' : '+ Give Loan'}
        </button>
      </div>

      {message && <div className={`alert alert-${messageType}`} onClick={() => setMessage('')}>{message}</div>}

      {totals && (
        <div className="stats-grid">
          <div className="stat-card" style={{ borderTopColor: '#e63946' }}>
            <div><p className="stat-label">Total Remaining</p><p className="stat-value">{formatRs(totals.totalRemaining)}</p></div>
          </div>
          <div className="stat-card income-card">
            <div><p className="stat-label">Total Repaid</p><p className="stat-value">{formatRs(totals.totalRepaid)}</p></div>
          </div>
          <div className="stat-card">
            <div><p className="stat-label">Active Loans</p><p className="stat-value">{totals.activeCount}</p></div>
          </div>
          <div className="stat-card">
            <div><p className="stat-label">Employees with Loans</p><p className="stat-value">{totals.employeeCount}</p></div>
          </div>
        </div>
      )}

      {showLoanForm && (
        <div className="card">
          <h3>Give Company Loan</h3>
          <form onSubmit={handleGiveLoan} className="form-grid">
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label>Employee</label>
              <select value={loanForm.employee} onChange={(e) => setLoanForm({ ...loanForm, employee: e.target.value })} required>
                <option value="">Select Employee</option>
                {employees.map((e) => (
                  <option key={e._id} value={e._id}>{e.name} — {e.position}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Loan Amount (Rs.)</label>
              <input type="number" value={loanForm.amount} onChange={(e) => setLoanForm({ ...loanForm, amount: e.target.value })} required min="1" />
            </div>
            <div className="form-group">
              <label>Date</label>
              <input type="date" value={loanForm.date} onChange={(e) => setLoanForm({ ...loanForm, date: e.target.value })} required className="date-input" />
            </div>
            <div className="form-group">
              <label>Paid From</label>
              <select value={loanForm.paidBy} onChange={(e) => setLoanForm({ ...loanForm, paidBy: e.target.value })}>
                <option value="cashier">Cashier</option>
                <option value="petty_cash">Petty Cash</option>
                <option value="owner">Owner</option>
              </select>
            </div>
            <div className="form-group">
              <label>Note</label>
              <input value={loanForm.note} onChange={(e) => setLoanForm({ ...loanForm, note: e.target.value })} placeholder="Reason for loan" />
            </div>
            <div className="form-group" style={{ alignSelf: 'end' }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Give Loan'}</button>
            </div>
          </form>
        </div>
      )}

      <div className="card filter-bar">
        <div className="form-group">
          <label>Status</label>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="active">Active</option>
            <option value="paid">Fully Paid</option>
            <option value="all">All</option>
          </select>
        </div>
      </div>

      <div className="card">
        <h3>Loan List</h3>
        {loading ? (
          <p className="empty-text">Loading...</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Date</th>
                <th>Loan Amount</th>
                <th>Remaining</th>
                <th>Paid From</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loans.length === 0 ? (
                <tr><td colSpan="7" className="empty-text">No loans found</td></tr>
              ) : loans.map((loan) => (
                <Fragment key={loan._id}>
                  <tr className={loan.remainingBalance > 0 ? 'advance-row-active' : ''}>
                    <td>
                      <strong>{loan.employee?.name}</strong>
                      <br /><small>{loan.employee?.position}</small>
                    </td>
                    <td>{formatLocalDate(loan.date)}</td>
                    <td>{formatRs(loan.amount)}</td>
                    <td className={loan.remainingBalance > 0 ? 'text-red' : 'text-green'}>
                      <strong>{formatRs(loan.remainingBalance)}</strong>
                    </td>
                    <td>{formatPaidBy(loan.paidBy)}</td>
                    <td>{loan.status === 'paid' ? 'Paid' : 'Active'}</td>
                    <td>
                      {loan.remainingBalance > 0 && (
                        <button className="btn btn-sm btn-primary" onClick={() => {
                          setRepayLoanId(loan._id);
                          setRepayForm({ ...emptyRepayForm, date: localDateStr(), amount: '' });
                        }}>Cash Repay</button>
                      )}
                      {' '}
                      <button className="btn btn-sm btn-secondary" onClick={() => setExpandedId(expandedId === loan._id ? null : loan._id)}>
                        {expandedId === loan._id ? 'Hide' : 'History'}
                      </button>
                      {' '}
                      {loan.paymentCount === 0 && (
                        <button className="btn btn-sm btn-danger" onClick={() => handleDeleteLoan(loan._id)}>Delete</button>
                      )}
                    </td>
                  </tr>
                  {repayLoanId === loan._id && (
                    <tr>
                      <td colSpan="7">
                        <form onSubmit={handleRepay} className="advance-form" style={{ maxWidth: 520 }}>
                          <p className="breakdown-hint">Cash repayment for <strong>{loan.employee?.name}</strong> — remaining {formatRs(loan.remainingBalance)}</p>
                          <div className="form-grid">
                            <div className="form-group">
                              <label>Amount (Rs.)</label>
                              <input type="number" value={repayForm.amount} onChange={(e) => setRepayForm({ ...repayForm, amount: e.target.value })} required min="1" max={loan.remainingBalance} />
                            </div>
                            <div className="form-group">
                              <label>Date</label>
                              <input type="date" value={repayForm.date} onChange={(e) => setRepayForm({ ...repayForm, date: e.target.value })} required className="date-input" />
                            </div>
                            <div className="form-group">
                              <label>Note</label>
                              <input value={repayForm.note} onChange={(e) => setRepayForm({ ...repayForm, note: e.target.value })} placeholder="Optional" />
                            </div>
                          </div>
                          <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>Save Repayment</button>
                          <button type="button" className="btn btn-secondary btn-sm" style={{ marginLeft: 8 }} onClick={() => setRepayLoanId(null)}>Cancel</button>
                        </form>
                      </td>
                    </tr>
                  )}
                  {expandedId === loan._id && (
                    <tr className="advance-detail-row">
                      <td colSpan="7">
                        {loan.note && <p className="breakdown-hint">Note: {loan.note}</p>}
                        {loan.payments?.length === 0 ? (
                          <p className="empty-text">No repayments yet — deduct from salary on the Salary page</p>
                        ) : (
                          <table className="table nested-table">
                            <thead>
                              <tr><th>Date</th><th>Source</th><th>Note</th><th>Amount</th><th></th></tr>
                            </thead>
                            <tbody>
                              {loan.payments.map((p) => (
                                <tr key={p._id}>
                                  <td>{formatLocalDate(p.date)}</td>
                                  <td>{p.source === 'salary' ? 'Salary Deduction' : 'Cash'}</td>
                                  <td>{p.note || '-'}</td>
                                  <td>{formatRs(p.amount)}</td>
                                  <td>
                                    {p.source === 'cash' && (
                                      <button className="btn btn-sm btn-danger" onClick={() => handleDeletePayment(p._id)}>Delete</button>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
