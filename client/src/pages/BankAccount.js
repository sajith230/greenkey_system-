import { useState, useEffect, useCallback, Fragment } from 'react';
import API from '../api';

function formatRs(n) {
  return `Rs. ${Number(n || 0).toLocaleString()}`;
}

const emptyCheckForm = { amount: '', customerName: '', checkNumber: '', description: '' };
const emptyDirectDepositForm = { amount: '', description: '' };

function formatEntryTime(date, createdAt) {
  const d = new Date(date);
  const isMidnight = d.getHours() === 0 && d.getMinutes() === 0;
  const source = isMidnight && createdAt ? new Date(createdAt) : d;
  return source.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function BankAccount() {
  const [balance, setBalance] = useState(null);
  const [activeForm, setActiveForm] = useState(null);
  const [checkForm, setCheckForm] = useState(emptyCheckForm);
  const [directDepositForm, setDirectDepositForm] = useState(emptyDirectDepositForm);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [checkDate, setCheckDate] = useState(new Date().toISOString().split('T')[0]);
  const [directDepositDate, setDirectDepositDate] = useState(new Date().toISOString().split('T')[0]);
  const [openingAmount, setOpeningAmount] = useState('');
  const [showOpeningForm, setShowOpeningForm] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('success');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [ledgerFilter, setLedgerFilter] = useState('all');
  const [historyYear, setHistoryYear] = useState(new Date().getFullYear());
  const [monthlyHistory, setMonthlyHistory] = useState(null);
  const [expandedMonth, setExpandedMonth] = useState(null);
  const [dailyTransfers, setDailyTransfers] = useState(null);
  const [pdfLoading, setPdfLoading] = useState(false);

  const fetchBalance = useCallback(() => {
    setLoading(true);
    API.get(`/bank/balance?date=${date}`)
      .then((res) => setBalance(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [date]);

  const fetchMonthlyHistory = useCallback(() => {
    API.get(`/bank/monthly-history?year=${historyYear}`)
      .then((res) => setMonthlyHistory(res.data))
      .catch(console.error);
  }, [historyYear]);

  const fetchDailyTransfers = useCallback(() => {
    API.get(`/bank/daily-transfers?date=${date}`)
      .then((res) => setDailyTransfers(res.data))
      .catch(console.error);
  }, [date]);

  useEffect(() => { fetchBalance(); }, [fetchBalance]);
  useEffect(() => { fetchMonthlyHistory(); }, [fetchMonthlyHistory]);
  useEffect(() => { fetchDailyTransfers(); }, [fetchDailyTransfers]);

  const refreshData = () => {
    fetchBalance();
    fetchMonthlyHistory();
    fetchDailyTransfers();
  };

  const showMessage = (text, type = 'success') => {
    setMessage(text);
    setMessageType(type);
  };

  const handleOpeningSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await API.post('/bank/opening-balance', { amount: Number(openingAmount) });
      showMessage('Opening bank balance saved!');
      setShowOpeningForm(false);
      setOpeningAmount('');
      refreshData();
    } catch (err) {
      showMessage(err.response?.data?.message || 'Error saving opening balance', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDirectDepositSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await API.post('/bank/deposit', {
        amount: Number(directDepositForm.amount),
        date: directDepositDate,
        description: directDepositForm.description,
      });
      showMessage('Direct bank deposit recorded — bank balance increased (cashier not affected)');
      setActiveForm(null);
      setDirectDepositForm(emptyDirectDepositForm);
      if (directDepositDate !== date) {
        setDate(directDepositDate);
      } else {
        refreshData();
      }
    } catch (err) {
      showMessage(err.response?.data?.message || 'Error saving deposit', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCheckSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await API.post('/bank/check', {
        amount: Number(checkForm.amount),
        date: checkDate,
        customerName: checkForm.customerName,
        checkNumber: checkForm.checkNumber,
        description: checkForm.description,
      });
      showMessage('Check issued successfully!');
      setActiveForm(null);
      setCheckForm(emptyCheckForm);
      refreshData();
    } catch (err) {
      showMessage(err.response?.data?.message || 'Error issuing check', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this entry?')) return;
    try {
      await API.delete(`/bank/transactions/${id}`);
      refreshData();
    } catch (err) {
      showMessage(err.response?.data?.message || 'Error deleting entry', 'error');
    }
  };

  const filteredLedger = (balance?.ledger || []).filter((item) => {
    if (ledgerFilter === 'all') return true;
    if (ledgerFilter === 'deposit') return item.type === 'deposit' || item.type === 'opening_balance';
    if (ledgerFilter === 'check') return item.type === 'check';
    if (ledgerFilter === 'pending') return item.status === 'pending';
    return true;
  });

  const isToday = date === new Date().toISOString().split('T')[0];
  const yearOptions = Array.from({ length: 6 }, (_, i) => new Date().getFullYear() - i);
  const monthsWithActivity = (monthlyHistory?.months || []).filter(
    (m) => m.depositCount > 0 || m.checkCount > 0,
  );

  const toggleMonth = (monthKey) => {
    setExpandedMonth((prev) => (prev === monthKey ? null : monthKey));
  };

  const handleDownloadTransferPdf = async () => {
    setPdfLoading(true);
    try {
      const res = await API.get(`/bank/daily-transfers/pdf?date=${date}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `direct_bank_transfers_${date}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      showMessage('Failed to download PDF. Please try again.', 'error');
    } finally {
      setPdfLoading(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Bank Account</h1>
          <p className="subtitle">Track bank balance, cashier deposits & checks to customers</p>
        </div>
        <div className="header-actions">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="date-input" />
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleDownloadTransferPdf}
            disabled={pdfLoading || loading}
          >
            {pdfLoading ? 'Generating...' : '📄 Direct Transfer PDF'}
          </button>
        </div>
      </div>

      {message && <div className={`alert alert-${messageType}`}>{message}</div>}

      {balance && !loading && (
        <div className={`card opening-balance-card ${balance.hasOpeningBalance ? 'set' : 'unset'}`}>
          <div className="opening-balance-header">
            <div>
              <h3>🏦 Bank Opening Balance</h3>
              <p className="breakdown-hint">Current available balance in your bank account</p>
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
                <label>Available Bank Balance (Rs.) *</label>
                <input
                  type="number"
                  value={openingAmount}
                  onChange={(e) => setOpeningAmount(e.target.value)}
                  required
                  min="0"
                  placeholder="e.g. 100000"
                />
              </div>
              <div className="opening-balance-actions">
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : balance.hasOpeningBalance ? 'Update Balance' : 'Set Opening Balance'}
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
        <button
          className={`cashier-action-btn ${activeForm === 'direct_deposit' ? 'active' : ''}`}
          onClick={() => { setActiveForm('direct_deposit'); setMessage(''); }}
        >
          <span>💰</span>
          <span>+ Direct Deposit</span>
        </button>
        <button
          className={`cashier-action-btn ${activeForm === 'check' ? 'active' : ''}`}
          onClick={() => { setActiveForm('check'); setMessage(''); }}
        >
          <span>📝</span>
          <span>+ Issue Check</span>
        </button>
      </div>

      <div className="card" style={{ marginBottom: '1rem' }}>
        <p className="breakdown-hint" style={{ margin: 0 }}>
          💡 <strong>Cashier deposits</strong> (cash to bank) are added from the Cashier page — reduces cashier balance and increases bank here.
          <br />
          <strong>Direct deposits</strong> below are for money received directly into the bank (does not affect cashier).
        </p>
      </div>

      {activeForm === 'direct_deposit' && (
        <div className="card form-card">
          <h3>Direct Bank Deposit</h3>
          <p className="breakdown-hint" style={{ marginBottom: '1rem' }}>
            Money deposited directly to bank — increases bank balance only, cashier is not affected.
            Use this for customer online bank transfers; they will appear on the Daily Report.
          </p>
          <form onSubmit={handleDirectDepositSubmit} className="form-grid">
            <div className="form-group">
              <label>Amount (Rs.) *</label>
              <input
                type="number"
                value={directDepositForm.amount}
                onChange={(e) => setDirectDepositForm({ ...directDepositForm, amount: e.target.value })}
                required
                min="1"
                placeholder="Enter deposit amount"
              />
            </div>
            <div className="form-group">
              <label>Deposit Date *</label>
              <input
                type="date"
                value={directDepositDate}
                onChange={(e) => setDirectDepositDate(e.target.value)}
                required
              />
            </div>
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label>Description</label>
              <input
                value={directDepositForm.description}
                onChange={(e) => setDirectDepositForm({ ...directDepositForm, description: e.target.value })}
                placeholder="e.g. Room 101 - Mr. Silva - online transfer"
              />
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Direct Deposit'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setActiveForm(null)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {activeForm === 'check' && (
        <div className="card form-card">
          <h3>Issue Check to Customer</h3>
          <p className="breakdown-hint" style={{ marginBottom: '1rem' }}>
            Balance will be reduced on the check date you enter below
          </p>
          <form onSubmit={handleCheckSubmit} className="form-grid">
            <div className="form-group">
              <label>Customer Name *</label>
              <input
                value={checkForm.customerName}
                onChange={(e) => setCheckForm({ ...checkForm, customerName: e.target.value })}
                required
                placeholder="e.g. Mr. Silva"
              />
            </div>
            <div className="form-group">
              <label>Check Number</label>
              <input
                value={checkForm.checkNumber}
                onChange={(e) => setCheckForm({ ...checkForm, checkNumber: e.target.value })}
                placeholder="e.g. CHQ-001"
              />
            </div>
            <div className="form-group">
              <label>Amount (Rs.) *</label>
              <input
                type="number"
                value={checkForm.amount}
                onChange={(e) => setCheckForm({ ...checkForm, amount: e.target.value })}
                required
                min="1"
                placeholder="Enter check amount"
              />
            </div>
            <div className="form-group">
              <label>Check Date *</label>
              <input
                type="date"
                value={checkDate}
                onChange={(e) => setCheckDate(e.target.value)}
                required
              />
            </div>
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label>Description</label>
              <input
                value={checkForm.description}
                onChange={(e) => setCheckForm({ ...checkForm, description: e.target.value })}
                placeholder="e.g. Refund for room cancellation"
              />
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Issue Check'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setActiveForm(null)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {loading && <div className="loading">Loading bank account data...</div>}

      {balance && !loading && (
        <>
          <div className="stats-grid">
            <div className="stat-card" style={{ borderTopColor: '#1d3557' }}>
              <span className="stat-icon">🏦</span>
              <div>
                <p className="stat-label">Opening Balance</p>
                <p className="stat-value">{formatRs(balance.openingBalance)}</p>
              </div>
            </div>
            <div className="stat-card income-card">
              <span className="stat-icon">💰</span>
              <div>
                <p className="stat-label">Total Deposits ({balance.counts?.deposits || 0})</p>
                <p className="stat-value">{formatRs(balance.totalDeposits)}</p>
              </div>
            </div>
            <div className="stat-card" style={{ borderTopColor: '#e63946' }}>
              <span className="stat-icon">📝</span>
              <div>
                <p className="stat-label">Checks Cleared ({balance.counts?.checks || 0})</p>
                <p className="stat-value">{formatRs(balance.totalChecks)}</p>
              </div>
            </div>
            <div className="stat-card" style={{ borderTopColor: '#f4a261' }}>
              <span className="stat-icon">⏳</span>
              <div>
                <p className="stat-label">Pending Checks ({balance.counts?.pendingChecks || 0})</p>
                <p className="stat-value">{formatRs(balance.pendingCheckTotal)}</p>
              </div>
            </div>
          </div>

          <div className="balance-banner">
            <div>
              <p>Opening Balance</p>
              <h2>{formatRs(balance.openingBalance)}</h2>
              <small>Starting bank balance</small>
            </div>
            <div>
              <p>Total Deposits</p>
              <h2>{formatRs(balance.totalDeposits)}</h2>
              <small>Money added to bank</small>
            </div>
            <div>
              <p>Checks Cleared</p>
              <h2>{formatRs(balance.totalChecks)}</h2>
              <small>Deducted by check date</small>
            </div>
            <div className="balance-final">
              <p>{isToday ? 'Current' : 'Balance as of'} {date}</p>
              <h2>{formatRs(balance.availableBalance)}</h2>
              <small>Opening + Deposits − Cleared Checks</small>
            </div>
          </div>

          <div className="card">
            <div className="ledger-header">
              <div>
                <h3>Daily Direct Bank Transfers ({dailyTransfers?.count || 0})</h3>
                <p className="ledger-hint">
                  Customer payments received directly to bank on {date} — total {formatRs(dailyTransfers?.total)}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleDownloadTransferPdf}
                disabled={pdfLoading}
              >
                {pdfLoading ? 'Generating...' : '📄 Download PDF'}
              </button>
            </div>
            <table className="table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Description</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {(!dailyTransfers?.deposits || dailyTransfers.deposits.length === 0) ? (
                  <tr><td colSpan="3" className="empty-text">No direct bank transfers for this date</td></tr>
                ) : dailyTransfers.deposits.map((item) => (
                  <tr key={item.id}>
                    <td>{formatEntryTime(item.date, item.createdAt)}</td>
                    <td>{item.description}</td>
                    <td className="text-green">{formatRs(item.amount)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="ledger-total-row">
                  <td colSpan="2"><strong>TOTAL DIRECT TRANSFERS</strong></td>
                  <td className="text-green"><strong>{formatRs(dailyTransfers?.total)}</strong></td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="card">
            <div className="ledger-header">
              <div>
                <h3>Bank Ledger</h3>
                <p className="ledger-hint">All deposits and checks — balance shown as of {date}</p>
              </div>
              <div className="ledger-filters">
                <button className={`filter-btn ${ledgerFilter === 'all' ? 'active' : ''}`} onClick={() => setLedgerFilter('all')}>All</button>
                <button className={`filter-btn ${ledgerFilter === 'deposit' ? 'active' : ''}`} onClick={() => setLedgerFilter('deposit')}>Deposits</button>
                <button className={`filter-btn ${ledgerFilter === 'check' ? 'active' : ''}`} onClick={() => setLedgerFilter('check')}>Checks</button>
                <button className={`filter-btn ${ledgerFilter === 'pending' ? 'active' : ''}`} onClick={() => setLedgerFilter('pending')}>Pending</button>
              </div>
            </div>
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Customer</th>
                  <th>Description</th>
                  <th>Check No.</th>
                  <th>IN</th>
                  <th>OUT</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filteredLedger.length === 0 ? (
                  <tr><td colSpan="9" className="empty-text">No entries yet. Set opening balance and add deposits or checks above.</td></tr>
                ) : filteredLedger.map((item) => (
                  <tr key={item.id} className={item.status === 'pending' ? 'row-pending' : ''}>
                    <td>{new Date(item.date).toLocaleDateString()}</td>
                    <td><span className={`badge badge-${item.type}`}>{item.label}</span></td>
                    <td>{item.customerName || '-'}</td>
                    <td>{item.description}</td>
                    <td>{item.checkNumber || '-'}</td>
                    <td className="text-green">{item.flow === 'in' ? formatRs(item.amount) : '-'}</td>
                    <td className="text-red">{item.flow === 'out' ? formatRs(item.amount) : '-'}</td>
                    <td>
                      <span className={`badge ${item.status === 'pending' ? 'badge-pending' : 'badge-completed'}`}>
                        {item.status === 'pending' ? 'Pending' : 'Cleared'}
                      </span>
                    </td>
                    <td>
                      {item.canDelete && (
                        <button className="btn btn-sm btn-danger" onClick={() => handleDelete(item.id)}>Delete</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="ledger-total-row">
                  <td colSpan="5"><strong>AVAILABLE BALANCE AS OF {date}</strong></td>
                  <td className="text-green"><strong>{formatRs(balance.openingBalance + balance.totalDeposits)}</strong></td>
                  <td className="text-red"><strong>{formatRs(balance.totalChecks)}</strong></td>
                  <td colSpan="2" className="balance-final-cell"><strong>{formatRs(balance.availableBalance)}</strong></td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="card">
            <div className="ledger-header">
              <div>
                <h3>Monthly Deposit & Payment History</h3>
                <p className="ledger-hint">Month-wise summary of bank deposits and check payments</p>
              </div>
              <div className="header-actions">
                <select
                  value={historyYear}
                  onChange={(e) => {
                    setHistoryYear(Number(e.target.value));
                    setExpandedMonth(null);
                  }}
                  className="date-input"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
            </div>

            <table className="table monthly-history-table">
              <thead>
                <tr>
                  <th></th>
                  <th>Month</th>
                  <th>Deposits</th>
                  <th>Total Deposited</th>
                  <th>Checks Paid</th>
                  <th>Total Checks</th>
                  <th>Net (In − Out)</th>
                </tr>
              </thead>
              <tbody>
                {monthsWithActivity.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="empty-text">
                      No deposits or check payments recorded for {historyYear}.
                    </td>
                  </tr>
                ) : monthsWithActivity.map((month) => (
                  <Fragment key={month.monthKey}>
                    <tr
                      key={month.monthKey}
                      className={`month-summary-row ${expandedMonth === month.monthKey ? 'expanded' : ''}`}
                      onClick={() => toggleMonth(month.monthKey)}
                    >
                      <td className="expand-cell">
                        <button type="button" className="btn-expand" aria-label="Toggle month details">
                          {expandedMonth === month.monthKey ? '▼' : '▶'}
                        </button>
                      </td>
                      <td><strong>{month.monthLabel}</strong></td>
                      <td>{month.depositCount}</td>
                      <td className="text-green">{formatRs(month.totalDeposits)}</td>
                      <td>{month.checkCount}</td>
                      <td className="text-red">{formatRs(month.totalChecks)}</td>
                      <td className={month.netAmount >= 0 ? 'text-green' : 'text-red'}>
                        <strong>{formatRs(month.netAmount)}</strong>
                      </td>
                    </tr>
                    {expandedMonth === month.monthKey && (
                      <tr key={`${month.monthKey}-details`} className="month-details-row">
                        <td colSpan="7">
                          <div className="month-details-grid">
                            <div>
                              <h4>Deposits — {month.monthLabel}</h4>
                              {month.deposits.length === 0 ? (
                                <p className="empty-text">No deposits this month</p>
                              ) : (
                                <table className="table nested-table">
                                  <thead>
                                    <tr>
                                      <th>Date</th>
                                      <th>Description</th>
                                      <th>Amount</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {month.deposits.map((d) => (
                                      <tr key={d.id}>
                                        <td>{new Date(d.date).toLocaleDateString()}</td>
                                        <td>{d.description || '-'}</td>
                                        <td className="text-green">{formatRs(d.amount)}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              )}
                            </div>
                            <div>
                              <h4>Check Payments — {month.monthLabel}</h4>
                              {month.checks.length === 0 ? (
                                <p className="empty-text">No checks this month</p>
                              ) : (
                                <table className="table nested-table">
                                  <thead>
                                    <tr>
                                      <th>Date</th>
                                      <th>Customer</th>
                                      <th>Check No.</th>
                                      <th>Description</th>
                                      <th>Amount</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {month.checks.map((c) => (
                                      <tr key={c.id}>
                                        <td>{new Date(c.date).toLocaleDateString()}</td>
                                        <td>{c.customerName || '-'}</td>
                                        <td>{c.checkNumber || '-'}</td>
                                        <td>{c.description || '-'}</td>
                                        <td className="text-red">{formatRs(c.amount)}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
              {monthlyHistory?.yearTotals && monthsWithActivity.length > 0 && (
                <tfoot>
                  <tr className="ledger-total-row">
                    <td></td>
                    <td><strong>{historyYear} Total</strong></td>
                    <td><strong>{monthlyHistory.yearTotals.depositCount}</strong></td>
                    <td className="text-green"><strong>{formatRs(monthlyHistory.yearTotals.totalDeposits)}</strong></td>
                    <td><strong>{monthlyHistory.yearTotals.checkCount}</strong></td>
                    <td className="text-red"><strong>{formatRs(monthlyHistory.yearTotals.totalChecks)}</strong></td>
                    <td className={monthlyHistory.yearTotals.netAmount >= 0 ? 'text-green' : 'text-red'}>
                      <strong>{formatRs(monthlyHistory.yearTotals.netAmount)}</strong>
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </>
      )}
    </div>
  );
}
