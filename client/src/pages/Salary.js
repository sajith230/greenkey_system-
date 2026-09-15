import { useState, useEffect, Fragment } from 'react';
import API from '../api';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function formatRs(n) {
  return `Rs. ${Number(n || 0).toLocaleString()}`;
}

function formatPaidBy(paidBy) {
  if (paidBy === 'owner') return 'Owner';
  if (paidBy === 'petty_cash') return 'Petty Cash';
  return 'Cashier';
}

function localDateStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatLocalDate(dateInput) {
  if (!dateInput) return '—';
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    return new Date(`${dateInput}T12:00:00`).toLocaleDateString('en-LK');
  }
  const d = new Date(dateInput);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).toLocaleDateString('en-LK');
}

export default function Salary() {
  const now = new Date();
  const [employees, setEmployees] = useState([]);
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [calculation, setCalculation] = useState(null);
  const [payments, setPayments] = useState([]);
  const [advanceSummary, setAdvanceSummary] = useState(null);
  const [showAdvanceForm, setShowAdvanceForm] = useState(false);
  const [advanceForm, setAdvanceForm] = useState({ amount: '', note: '', date: localDateStr(), paidBy: 'cashier' });
  const [payForm, setPayForm] = useState({ deductions: 0, bonuses: 0, loanPayment: 0, note: '' });
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('success');
  const [activeTab, setActiveTab] = useState('pay');

  useEffect(() => {
    API.get('/employees').then((res) => setEmployees(res.data.filter((e) => e.isActive !== false)));
    fetchPayments();
    fetchAdvanceSummary();
  }, [month, year]);

  const fetchPayments = () => {
    API.get(`/salary/payments?month=${month}&year=${year}`)
      .then((res) => setPayments(res.data))
      .catch(console.error);
  };

  const fetchAdvanceSummary = () => {
    API.get(`/salary/advances/summary?month=${month}&year=${year}`)
      .then((res) => setAdvanceSummary(res.data))
      .catch(console.error);
  };

  const calculateSalary = async () => {
    if (!selectedEmployee) return;
    const res = await API.get(`/salary/calculate/${selectedEmployee}?month=${month}&year=${year}`);
    setCalculation(res.data);
  };

  useEffect(() => {
    if (selectedEmployee) {
      calculateSalary();
      setPayForm({ deductions: 0, bonuses: 0, loanPayment: 0, note: '' });
    } else setCalculation(null);
  }, [selectedEmployee, month, year]);

  const handleAddAdvance = async (e) => {
    e.preventDefault();
    if (!selectedEmployee) return;
    try {
      const res = await API.post('/salary/advances', {
        employee: selectedEmployee,
        amount: Number(advanceForm.amount),
        note: advanceForm.note,
        month: Number(month),
        year: Number(year),
        date: advanceForm.date || localDateStr(),
        paidBy: advanceForm.paidBy,
      });
      const advanceDate = advanceForm.date || localDateStr();
      const paidBy = res.data.paidBy || advanceForm.paidBy;
      setAdvanceForm({ amount: '', note: '', date: localDateStr(), paidBy: 'cashier' });
      setShowAdvanceForm(false);
      const empName = res.data.advance?.employee?.name || employees.find((e) => e._id === selectedEmployee)?.name || 'employee';
      const dateLabel = new Date(advanceDate + 'T12:00:00').toLocaleDateString();
      let paymentMsg = 'Paid by owner — cashier and petty cash not affected.';
      if (paidBy === 'cashier') {
        paymentMsg = `${formatRs(res.data.cashierDeducted)} deducted from cashier on ${dateLabel}.`;
      } else if (paidBy === 'petty_cash') {
        paymentMsg = `${formatRs(res.data.pettyCashDeducted)} deducted from petty cash on ${dateLabel}.`;
      }
      setMessage(`Advance recorded for ${empName}! ${paymentMsg} Leftover: ${formatRs(res.data.leftover)}.`);
      setMessageType('success');
      calculateSalary();
      fetchAdvanceSummary();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Error saving advance');
      setMessageType('error');
    }
  };

  const handleDeleteAdvance = async (id, paidBy) => {
    let msg = 'Delete this advance?';
    if (paidBy === 'cashier') msg = 'Delete this advance? Cashier entry will be removed too.';
    else if (paidBy === 'petty_cash') msg = 'Delete this advance? Petty cash entry will be restored too.';
    if (!window.confirm(msg)) return;
    try {
      await API.delete(`/salary/advances/${id}`);
      setMessage('Advance deleted');
      setMessageType('success');
      calculateSalary();
      fetchAdvanceSummary();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Error deleting advance');
      setMessageType('error');
    }
  };

  const handleChangePaidBy = async (id, paidBy) => {
    try {
      const res = await API.patch(`/salary/advances/${id}/paid-by`, { paidBy });
      setMessage(res.data.message || 'Paid by updated');
      setMessageType('success');
      calculateSalary();
      fetchAdvanceSummary();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Error updating paid by');
      setMessageType('error');
    }
  };

  const handlePaySalary = async () => {
    if (!selectedEmployee || !calculation) return;
    if (calculation.alreadyPaid) {
      setMessage('Salary already paid for this month');
      setMessageType('error');
      return;
    }
    try {
      const loanPay = Number(payForm.loanPayment) || 0;
      const net = calculation.basicSalary + Number(payForm.bonuses || 0) - calculation.totalAdvances - Number(payForm.deductions || 0) - loanPay;
      const res = await API.post('/salary/pay', {
        employeeId: selectedEmployee,
        month: Number(month),
        year: Number(year),
        deductions: Number(payForm.deductions) || 0,
        bonuses: Number(payForm.bonuses) || 0,
        loanPayment: loanPay,
        note: payForm.note,
      });
      const empName = res.data.employee?.name || calculation.employee.name;
      const safeName = empName.replace(/\s+/g, '_');
      const filename = `paysheet_${safeName}_${MONTHS[month - 1]}_${year}.pdf`;
      const loanMsg = loanPay > 0 ? ` Loan deducted: ${formatRs(loanPay)}.` : '';
      setMessage(`Salary paid! ${formatRs(net)} deducted from cashier.${loanMsg} Downloading paysheet PDF...`);
      setMessageType('success');
      setPayForm({ deductions: 0, bonuses: 0, loanPayment: 0, note: '' });
      calculateSalary();
      fetchPayments();
      fetchAdvanceSummary();
      if (res.data._id) {
        try {
          await downloadPdf(`/api/salary/paysheet/${res.data._id}/pdf`, filename);
        } catch {
          setMessage(`Salary paid but PDF download failed. Use the PDF button in payment history.`);
        }
      }
    } catch (err) {
      setMessage(err.response?.data?.message || 'Error paying salary');
      setMessageType('error');
    }
  };

  const downloadAdvancePdf = async (advanceId, employeeName, { print = false } = {}) => {
    const token = localStorage.getItem('token');
    const res = await fetch(`/api/salary/advances/${advanceId}/pdf`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error('Failed to generate PDF');
    const blob = await res.blob();
    const safeName = (employeeName || 'employee').replace(/\s+/g, '_');
    const filename = `advance_${safeName}_${localDateStr()}.pdf`;
    const blobUrl = window.URL.createObjectURL(blob);

    if (print) {
      const printWindow = window.open(blobUrl);
      if (printWindow) {
        printWindow.onload = () => {
          printWindow.focus();
          printWindow.print();
        };
      }
    }

    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60000);
  };

  const downloadPdf = async (url, filename) => {
    const token = localStorage.getItem('token');
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    const blob = await res.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    a.click();
    window.URL.revokeObjectURL(blobUrl);
  };


  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Salary Management</h1>
          <p className="subtitle">Advances & loan repayments reduce salary — download paysheet PDF</p>
        </div>
      </div>

      {message && <div className={`alert alert-${messageType}`} onClick={() => setMessage('')}>{message}</div>}

      <div className="tabs">
        <button className={`tab ${activeTab === 'pay' ? 'active' : ''}`} onClick={() => setActiveTab('pay')}>Pay Salary</button>
        <button className={`tab ${activeTab === 'advances' ? 'active' : ''}`} onClick={() => setActiveTab('advances')}>Advance Table</button>
        <button className={`tab ${activeTab === 'history' ? 'active' : ''}`} onClick={() => setActiveTab('history')}>Payment History</button>
      </div>

      <div className="card filter-bar">
        <div className="form-group">
          <label>Month</label>
          <select value={month} onChange={(e) => setMonth(e.target.value)}>
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label>Year</label>
          <select value={year} onChange={(e) => setYear(e.target.value)}>
            {[2024, 2025, 2026, 2027].map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <div className="form-group" style={{ flex: 2 }}>
          <label>Employee</label>
          <select value={selectedEmployee} onChange={(e) => setSelectedEmployee(e.target.value)}>
            <option value="">Select Employee</option>
            {employees.map((e) => <option key={e._id} value={e._id}>{e.name} — {e.position}</option>)}
          </select>
        </div>
      </div>

      {advanceSummary && (
        <div className="stats-grid">
          <div className="stat-card" style={{ borderTopColor: '#e63946' }}>
            <div><p className="stat-label">Total Advances Given</p><p className="stat-value">{formatRs(advanceSummary.totals.totalAdvances)}</p></div>
          </div>
          <div className="stat-card income-card">
            <div><p className="stat-label">Total Leftover Salary</p><p className="stat-value">{formatRs(advanceSummary.totals.totalLeftover)}</p></div>
          </div>
          <div className="stat-card">
            <div><p className="stat-label">Employees with Advances</p><p className="stat-value">{advanceSummary.totals.employeesWithAdvances}</p></div>
          </div>
        </div>
      )}

      {activeTab === 'pay' && calculation && (
        <div className="grid-2">
          <div className="card">
            <h3>Salary Calculation — {MONTHS[month - 1]} {year}</h3>
            <p className="breakdown-hint">Employee: <strong>{calculation.employee.name}</strong></p>
            <div className="salary-breakdown">
              <div className="salary-row"><span>Basic Salary</span><span>{formatRs(calculation.basicSalary)}</span></div>
              <div className="salary-row"><span>Bonuses</span><span>{formatRs(payForm.bonuses)}</span></div>
              <div className="salary-row deduct"><span>Advances ({calculation.advances.length})</span><span>- {formatRs(calculation.totalAdvances)}</span></div>
              <div className="salary-row deduct"><span>Loan Payment</span><span>- {formatRs(payForm.loanPayment)}</span></div>
              <div className="salary-row deduct"><span>Other Deductions</span><span>- {formatRs(payForm.deductions)}</span></div>
              {(calculation.totalLoanRemaining > 0) && (
                <div className="salary-row"><span>Loan Balance Remaining</span><span className="text-red">{formatRs(calculation.totalLoanRemaining)}</span></div>
              )}
              <div className="salary-row"><span>Leftover (before pay)</span><span>{formatRs(calculation.leftover)}</span></div>
              <div className="salary-row total">
                <span>Net Salary to Pay</span>
                <span>{formatRs(calculation.basicSalary + Number(payForm.bonuses || 0) - calculation.totalAdvances - Number(payForm.deductions || 0) - Number(payForm.loanPayment || 0))}</span>
              </div>
            </div>

            {!calculation.alreadyPaid ? (
              <div className="pay-form">
                <div className="form-grid">
                  <div className="form-group">
                    <label>Bonuses (Rs.)</label>
                    <input type="number" value={payForm.bonuses} onChange={(e) => setPayForm({ ...payForm, bonuses: e.target.value })} min="0" />
                  </div>
                  <div className="form-group">
                    <label>Other Deductions (Rs.)</label>
                    <input type="number" value={payForm.deductions} onChange={(e) => setPayForm({ ...payForm, deductions: e.target.value })} min="0" />
                  </div>
                  <div className="form-group">
                    <label>Loan Payment (Rs.)</label>
                    <input
                      type="number"
                      value={payForm.loanPayment}
                      onChange={(e) => setPayForm({ ...payForm, loanPayment: e.target.value })}
                      min="0"
                      max={calculation.totalLoanRemaining || 0}
                      disabled={!calculation.totalLoanRemaining}
                    />
                    <small className="breakdown-hint">
                      {calculation.totalLoanRemaining > 0
                        ? `Max: ${formatRs(calculation.totalLoanRemaining)} — deducted from salary & reduces loan balance`
                        : 'No active company loan for this employee'}
                    </small>
                  </div>
                </div>
                <button className="btn btn-primary" onClick={handlePaySalary}>Process Payment (Cashier −)</button>
                <button className="btn btn-secondary" onClick={() => setShowAdvanceForm(!showAdvanceForm)} style={{ marginLeft: 8 }}>
                  + Give Advance
                </button>
              </div>
            ) : (
              <div className="alert alert-info">
                Already paid!
                <button className="btn btn-sm btn-primary" style={{ marginLeft: 12 }} onClick={() => downloadPdf(`/api/salary/paysheet/${calculation.existingPayment._id}/pdf`, 'paysheet.pdf')}>
                  Download Paysheet PDF
                </button>
              </div>
            )}
          </div>

          <div className="card">
            <h3>Advances — {calculation.employee.name}</h3>
            {showAdvanceForm && (
              <form onSubmit={handleAddAdvance} className="advance-form">
                <p className="breakdown-hint">Leftover available: <strong>{formatRs(calculation.leftover)}</strong></p>
                <div className="form-group">
                  <label>Advance Amount (Rs.)</label>
                  <input type="number" value={advanceForm.amount} onChange={(e) => setAdvanceForm({ ...advanceForm, amount: e.target.value })} required min="1" max={calculation.leftover} />
                </div>
                <div className="form-group">
                  <label>Paid By</label>
                  <select
                    value={advanceForm.paidBy}
                    onChange={(e) => setAdvanceForm({ ...advanceForm, paidBy: e.target.value })}
                  >
                    <option value="cashier">Cashier</option>
                    <option value="petty_cash">Petty Cash</option>
                    <option value="owner">Owner</option>
                  </select>
                  <small className="breakdown-hint">
                    {advanceForm.paidBy === 'cashier'
                      ? 'Amount will be deducted from cashier balance on the advance date'
                      : advanceForm.paidBy === 'petty_cash'
                        ? 'Amount will be deducted from petty cash balance (not cashier)'
                        : 'Owner payment — cashier and petty cash will not change'}
                  </small>
                </div>
                <div className="form-group">
                  <label>Advance Date</label>
                  <input
                    type="date"
                    value={advanceForm.date}
                    onChange={(e) => setAdvanceForm({ ...advanceForm, date: e.target.value })}
                    required
                    className="date-input"
                  />
                </div>
                <div className="form-group">
                  <label>Note</label>
                  <input value={advanceForm.note} onChange={(e) => setAdvanceForm({ ...advanceForm, note: e.target.value })} placeholder="Reason for advance" />
                </div>
                <button type="submit" className="btn btn-primary btn-sm">Save</button>
              </form>
            )}
            {calculation.advances.length === 0 ? (
              <p className="empty-text">No advances this month</p>
            ) : (
              <table className="table">
                <thead><tr><th>Date</th><th>Paid By</th><th>Note</th><th>Amount</th><th>PDF</th><th></th></tr></thead>
                <tbody>
                  {calculation.advances.map((a) => (
                    <tr key={a._id}>
                      <td>{formatLocalDate(a.date)}</td>
                      <td>
                        <select
                          value={a.paidBy || 'cashier'}
                          onChange={(e) => handleChangePaidBy(a._id, e.target.value)}
                          className="paid-by-select"
                        >
                          <option value="cashier">Cashier</option>
                          <option value="petty_cash">Petty Cash</option>
                          <option value="owner">Owner</option>
                        </select>
                      </td>
                      <td>{a.note || '-'}</td>
                      <td>{formatRs(a.amount)}</td>
                      <td>
                        <button className="btn btn-sm btn-primary" onClick={() => downloadAdvancePdf(a._id, calculation.employee.name, { print: true })}>Print PDF</button>
                      </td>
                      <td>
                        <button className="btn btn-sm btn-danger" onClick={() => handleDeleteAdvance(a._id, a.paidBy)}>Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {activeTab === 'advances' && advanceSummary && (
        <div className="card">
          <h3>Advance Table — {MONTHS[month - 1]} {year}</h3>
          <p className="ledger-hint">Shows each employee's salary, total advances given, and leftover money</p>
          <table className="table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Position</th>
                <th>Basic Salary</th>
                <th>Advances (#)</th>
                <th>Total Advanced</th>
                <th>Leftover Salary</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {advanceSummary.rows.length === 0 ? (
                <tr><td colSpan="7" className="empty-text">No employees</td></tr>
              ) : advanceSummary.rows.map((row) => (
                <Fragment key={row.employee._id}>
                  <tr className={row.totalAdvances > 0 ? 'advance-row-active' : ''}>
                    <td><strong>{row.employee.name}</strong></td>
                    <td>{row.employee.position}</td>
                    <td>{formatRs(row.employee.basicSalary)}</td>
                    <td>{row.advanceCount}</td>
                    <td className="text-red">{formatRs(row.totalAdvances)}</td>
                    <td className={row.leftover >= 0 ? 'text-green' : 'text-red'}><strong>{formatRs(row.leftover)}</strong></td>
                    <td>
                      {row.advances.length > 0 ? `${row.advances.length} advance(s)` : '-'}
                    </td>
                  </tr>
                  {row.advances.length > 0 && (
                    <tr className="advance-detail-row">
                      <td colSpan="7">
                        <table className="table nested-table">
                          <thead>
                            <tr><th>Date</th><th>Paid By</th><th>Note</th><th>Amount</th><th>PDF</th><th>Action</th></tr>
                          </thead>
                          <tbody>
                            {row.advances.map((a) => (
                              <tr key={a._id}>
                                <td>{formatLocalDate(a.date)}</td>
                                <td>
                        <select
                          value={a.paidBy || 'cashier'}
                          onChange={(e) => handleChangePaidBy(a._id, e.target.value)}
                          className="paid-by-select"
                        >
                          <option value="cashier">Cashier</option>
                          <option value="petty_cash">Petty Cash</option>
                          <option value="owner">Owner</option>
                        </select>
                      </td>
                                <td>{a.note || '-'}</td>
                                <td>{formatRs(a.amount)}</td>
                                <td>
                                  <button className="btn btn-sm btn-primary" onClick={() => downloadAdvancePdf(a._id, row.employee.name, { print: true })}>Print PDF</button>
                                </td>
                                <td>
                                  <button className="btn btn-sm btn-danger" onClick={() => handleDeleteAdvance(a._id, a.paidBy)}>Delete</button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
            <tfoot>
              <tr className="ledger-total-row">
                <td colSpan="4"><strong>TOTAL</strong></td>
                <td className="text-red"><strong>{formatRs(advanceSummary.totals.totalAdvances)}</strong></td>
                <td className="text-green"><strong>{formatRs(advanceSummary.totals.totalLeftover)}</strong></td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {activeTab === 'history' && (
        <div className="card">
          <h3>Payment History — {MONTHS[month - 1]} {year}</h3>
          <table className="table">
            <thead>
              <tr><th>Employee</th><th>Basic</th><th>Advances</th><th>Loan</th><th>Net Paid</th><th>Paid Date</th><th>PDF</th></tr>
            </thead>
            <tbody>
              {payments.length === 0 ? (
                <tr><td colSpan="7" className="empty-text">No payments this month</td></tr>
              ) : payments.map((p) => (
                <tr key={p._id}>
                  <td><strong>{p.employee?.name}</strong><br /><small>{p.employee?.position}</small></td>
                  <td>{formatRs(p.basicSalary)}</td>
                  <td>{formatRs(p.totalAdvances)}</td>
                  <td>{formatRs(p.loanPayment)}</td>
                  <td><strong>{formatRs(p.netSalary)}</strong></td>
                  <td>{formatLocalDate(p.paidDate)}</td>
                  <td>
                    <button className="btn btn-sm btn-primary" onClick={() => downloadPdf(`/api/salary/paysheet/${p._id}/pdf`, 'paysheet.pdf')}>📄 PDF</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'pay' && !calculation && (
        <div className="card"><p className="empty-text">Select an employee to manage salary and advances</p></div>
      )}
    </div>
  );
}
