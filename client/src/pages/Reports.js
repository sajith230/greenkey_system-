import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import API from '../api';

function formatRs(n) {
  return `Rs. ${Number(n || 0).toLocaleString()}`;
}

function formatEntryTime(date, createdAt) {
  const d = new Date(date);
  const isMidnight = d.getHours() === 0 && d.getMinutes() === 0;
  const source = isMidnight && createdAt ? new Date(createdAt) : d;
  return source.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function Reports() {
  const [searchParams] = useSearchParams();
  const [date, setDate] = useState(searchParams.get('date') || new Date().toISOString().split('T')[0]);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(null);

  const fetchReport = useCallback(() => {
    setLoading(true);
    API.get(`/dashboard/daily-report?date=${date}`)
      .then((res) => setReport(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [date]);

  useEffect(() => { fetchReport(); }, [fetchReport]);

  useEffect(() => {
    const refresh = () => fetchReport();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [fetchReport]);

  const handlePrint = () => window.print();

  const handleDeleteLedgerItem = async (item) => {
    const confirmMsg = item.deleteType === 'advance'
      ? 'Delete this salary advance? Cashier entry will be removed too.'
      : item.deleteType === 'payment'
        ? 'Delete this salary payment? Cashier entry will be removed and salary can be paid again.'
        : 'Delete this entry?';
    if (!window.confirm(confirmMsg)) return;
    try {
      await API.delete(`/cashier/transactions/${item.id}`);
      fetchReport();
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || 'Failed to delete entry');
    }
  };

  const handleDownloadPdf = async (type) => {
    setPdfLoading(type);
    try {
      const res = await API.get(`/dashboard/daily-report/pdf?date=${date}&type=${type}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `daily_report_${type}_${date}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      alert('Failed to download PDF. Please try again.');
    } finally {
      setPdfLoading(null);
    }
  };

  const handleDownloadTransferPdf = async () => {
    setPdfLoading('transfers');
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
      alert('Failed to download transfer PDF. Please try again.');
    } finally {
      setPdfLoading(null);
    }
  };

  const c = report?.cashier;
  const breakdown = c?.breakdown || {};
  const bankTransfers = report?.bankTransfers;
  const pendingBills = report?.pendingBills;
  const totalRevenue = (c?.dayCashIn || 0) + (bankTransfers?.total || 0);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Daily Cash Report</h1>
          <p className="subtitle">Green Key Pvt — Full daily cashier & business report</p>
        </div>
        <div className="header-actions">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="date-input" />
          <button className="btn btn-secondary" onClick={fetchReport} disabled={loading}>
            {loading ? 'Loading...' : '🔄 Refresh'}
          </button>
          <button className="btn btn-secondary" onClick={handlePrint}>🖨️ Print</button>
          <button className="btn btn-primary" onClick={() => handleDownloadPdf('summary')} disabled={!!pdfLoading || loading}>
            {pdfLoading === 'summary' ? 'Generating...' : '📄 Summary PDF'}
          </button>
          <button className="btn btn-primary" onClick={() => handleDownloadPdf('full')} disabled={!!pdfLoading || loading}>
            {pdfLoading === 'full' ? 'Generating...' : '📋 Full Detail PDF'}
          </button>
          <button className="btn btn-primary" onClick={handleDownloadTransferPdf} disabled={!!pdfLoading || loading}>
            {pdfLoading === 'transfers' ? 'Generating...' : '🏦 Direct Transfer PDF'}
          </button>
        </div>
      </div>

      {loading && <div className="loading">Loading report...</div>}

      {report && !loading && c && (
        <div className="report-container" id="report">
          <div className="report-header">
            <h2>🔑 Green Key Pvt</h2>
            <p>Daily Cashier Report — {report.date}</p>
            <p>Owner Contact: 0778651767</p>
          </div>

          <h3 className="section-title">Cash Summary</h3>
          <div className="stats-grid">
            <div className="stat-card" style={{ borderTopColor: '#f4a261' }}>
              <div><p className="stat-label">Opening Cash</p><p className="stat-value">{formatRs(c.openingBalance)}</p></div>
            </div>
            <div className="stat-card income-card">
              <div><p className="stat-label">Room Bills</p><p className="stat-value">{formatRs(c.roomIncome)}</p></div>
            </div>
            <div className="stat-card income-card">
              <div><p className="stat-label">Restaurant Bills</p><p className="stat-value">{formatRs(c.restaurantIncome)}</p></div>
            </div>
            <div className="stat-card income-card">
              <div><p className="stat-label">Other Income</p><p className="stat-value">{formatRs(c.otherIncome)}</p></div>
            </div>
            <div className="stat-card" style={{ borderTopColor: '#e63946' }}>
              <div><p className="stat-label">Daily Costs</p><p className="stat-value">{formatRs(c.dailyCost)}</p></div>
            </div>
            <div className="stat-card" style={{ borderTopColor: '#c1121f' }}>
              <div><p className="stat-label">Salary Advances ({c.counts?.salaryAdvances || 0})</p><p className="stat-value">{formatRs(c.salaryAdvance)}</p></div>
            </div>
            <div className="stat-card" style={{ borderTopColor: '#9d4edd' }}>
              <div><p className="stat-label">Salary Payments ({c.counts?.salaryPayments || 0})</p><p className="stat-value">{formatRs(c.salaryPayment)}</p></div>
            </div>
            <div className="stat-card" style={{ borderTopColor: '#1d3557' }}>
              <div><p className="stat-label">Bank Deposits (Cash Out)</p><p className="stat-value">{formatRs(c.bankDeposit)}</p></div>
            </div>
            <div className="stat-card income-card" style={{ borderTopColor: '#457b9d' }}>
              <div><p className="stat-label">Online Bank Transfers ({bankTransfers?.count || 0})</p><p className="stat-value">{formatRs(bankTransfers?.total)}</p></div>
            </div>
            <div className="stat-card" style={{ borderTopColor: '#e9c46a' }}>
              <div><p className="stat-label">Pending Bills ({pendingBills?.pendingCount || 0})</p><p className="stat-value">{formatRs(pendingBills?.pendingTotal)}</p></div>
            </div>
          </div>

          <div className="grid-2">
            <div className="card breakdown-card breakdown-system">
              <h3>🖥️ System Income (Auto)</h3>
              <div className="breakdown-rows">
                <div className="breakdown-row">
                  <span>Restaurant from Orders</span>
                  <strong>{formatRs(breakdown.systemRestaurantIncome)}</strong>
                </div>
                <div className="breakdown-row total">
                  <span>System Total</span>
                  <strong>{formatRs(breakdown.systemRestaurantIncome || 0)}</strong>
                </div>
              </div>
            </div>
            <div className="card breakdown-card breakdown-manual">
              <h3>💵 Cashier Manual Entries</h3>
              <div className="breakdown-rows">
                <div className="breakdown-row">
                  <span>Manual Room Bills</span>
                  <strong>{formatRs(breakdown.manualRoomIncome)}</strong>
                </div>
                <div className="breakdown-row">
                  <span>Manual Restaurant Bills</span>
                  <strong>{formatRs(breakdown.manualRestaurantIncome)}</strong>
                </div>
                <div className="breakdown-row out">
                  <span>Daily Costs</span>
                  <strong>{formatRs(c.dailyCost)}</strong>
                </div>
                <div className="breakdown-row out">
                  <span>Salary Advances</span>
                  <strong>{formatRs(c.salaryAdvance)}</strong>
                </div>
                <div className="breakdown-row out">
                  <span>Salary Payments</span>
                  <strong>{formatRs(c.salaryPayment)}</strong>
                </div>
                <div className="breakdown-row out">
                  <span>Bank Deposits</span>
                  <strong>{formatRs(c.bankDeposit)}</strong>
                </div>
              </div>
            </div>
          </div>

          <div className="balance-banner">
            <div><p>Opening Cash</p><h3>{formatRs(c.openingBalance)}</h3></div>
            <div><p>Today's Cash Income</p><h3>{formatRs(c.dayCashIn)}</h3></div>
            <div><p>Online Bank Transfers</p><h3>{formatRs(bankTransfers?.total)}</h3></div>
            <div><p>Total Cash OUT</p><h3>{formatRs(c.totalCashOut)}</h3></div>
            <div className="balance-final"><p>Closing Cash Balance</p><h3>{formatRs(c.cashBalance)}</h3></div>
          </div>

          <div className="card">
            <h3>Online Bank Transfers — Direct Deposits ({bankTransfers?.count || 0})</h3>
            <p className="breakdown-hint" style={{ marginBottom: '1rem' }}>
              Customer payments received directly to bank (recorded as Direct Deposit on Bank Account page)
            </p>
            <table className="table">
              <thead>
                <tr><th>Time</th><th>Description</th><th>Amount</th></tr>
              </thead>
              <tbody>
                {(!bankTransfers?.deposits || bankTransfers.deposits.length === 0) ? (
                  <tr><td colSpan="3" className="empty-text">No online bank transfers today</td></tr>
                ) : bankTransfers.deposits.map((item) => (
                  <tr key={item.id}>
                    <td>{formatEntryTime(item.date, item.createdAt)}</td>
                    <td>{item.description}</td>
                    <td className="text-green">{formatRs(item.amount)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="ledger-total-row">
                  <td colSpan="2"><strong>TOTAL ONLINE BANK TRANSFERS</strong></td>
                  <td className="text-green"><strong>{formatRs(bankTransfers?.total)}</strong></td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="card">
            <h3>Pending Bills — Not Yet Collected ({pendingBills?.pendingCount || 0}) — Total {formatRs(pendingBills?.pendingTotal)}</h3>
            <p className="breakdown-hint" style={{ marginBottom: '1rem' }}>
              Unpaid bills recorded on this date. These amounts are not included in cash income until collected.
            </p>
            <table className="table">
              <thead>
                <tr><th>Date</th><th>Time</th><th>Type</th><th>Customer</th><th>Description</th><th>Amount</th><th>Status</th></tr>
              </thead>
              <tbody>
                {(!pendingBills?.bills || pendingBills.bills.length === 0) ? (
                  <tr><td colSpan="7" className="empty-text">No pending bills for this date</td></tr>
                ) : pendingBills.bills.map((bill) => (
                  <tr key={bill._id} className={bill.status === 'pending' ? 'row-pending' : ''}>
                    <td>{new Date(bill.date).toLocaleDateString()}</td>
                    <td>{formatEntryTime(bill.date, bill.createdAt)}</td>
                    <td>{bill.billType === 'room' ? 'Room' : bill.billType === 'restaurant' ? 'Restaurant' : 'Other'}</td>
                    <td>{bill.customerName || '—'}</td>
                    <td>{bill.description}{bill.note ? ` (${bill.note})` : ''}</td>
                    <td className="text-green">{formatRs(bill.amount)}</td>
                    <td>
                      <span className={`badge ${bill.status === 'collected' ? 'badge-completed' : 'badge-pending'}`}>
                        {bill.status === 'collected' ? 'Collected' : 'Pending'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="ledger-total-row">
                  <td colSpan="5"><strong>OUTSTANDING (PENDING)</strong></td>
                  <td className="text-green"><strong>{formatRs(pendingBills?.pendingTotal)}</strong></td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="card">
            <h3>Full Cashier Ledger</h3>
            <table className="table">
              <thead>
                <tr><th>Time</th><th>Type</th><th>Description</th><th>Payment</th><th>IN</th><th>OUT</th><th>Source</th><th>Action</th></tr>
              </thead>
              <tbody>
                {(!c.ledger || c.ledger.length === 0) ? (
                  <tr><td colSpan="8" className="empty-text">No entries</td></tr>
                ) : c.ledger.map((item) => (
                  <tr key={item.id}>
                    <td>{formatEntryTime(item.date, item.createdAt)}</td>
                    <td>{item.label}</td>
                    <td>{item.description}</td>
                    <td>{item.paymentMethod || 'cash'}</td>
                    <td className="text-green">{item.flow === 'in' ? formatRs(item.amount) : '-'}</td>
                    <td className="text-red">{item.flow === 'out' ? formatRs(item.amount) : '-'}</td>
                    <td>{item.source === 'system' ? 'System' : item.source === 'salary' ? 'Salary' : 'Cashier'}</td>
                    <td className="action-cell">
                      {item.canDelete ? (
                        <button type="button" className="btn btn-sm btn-danger" onClick={() => handleDeleteLedgerItem(item)}>Delete</button>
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
                  <td className="text-green"><strong>{formatRs(c.totalCashIn)}</strong></td>
                  <td className="text-red"><strong>{formatRs(c.totalCashOut)}</strong></td>
                  <td colSpan="2" className="balance-final-cell"><strong>Balance: {formatRs(c.cashBalance)}</strong></td>
                </tr>
              </tfoot>
            </table>
          </div>

          {report.salary && (
            <div className="card">
              <h3>Salary Advances Today ({report.salary.count}) — Total {formatRs(report.salary.total)}</h3>
              <table className="table">
                <thead>
                  <tr><th>Employee</th><th>Position</th><th>Paid By</th><th>Time</th><th>Note</th><th>Amount</th></tr>
                </thead>
                <tbody>
                  {report.salary.advances.length === 0 ? (
                    <tr><td colSpan="6" className="empty-text">No salary advances today</td></tr>
                  ) : report.salary.advances.map((a) => (
                    <tr key={a._id}>
                      <td><strong>{a.employee?.name}</strong></td>
                      <td>{a.employee?.position}</td>
                      <td>{a.paidBy === 'owner' ? 'Owner' : 'Cashier'}</td>
                      <td>{formatEntryTime(a.date, a.createdAt)}</td>
                      <td>{a.note || '-'}</td>
                      <td className="text-red">{formatRs(a.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="grid-2">
            <div className="card">
              <h3>Room Bookings ({report.room.count})</h3>
              <table className="table">
                <thead><tr><th>Guest</th><th>ID No.</th><th>Address</th><th>Room</th><th>Nights</th><th>Amount</th><th>Status</th></tr></thead>
                <tbody>
                  {report.room.bookings.length === 0 ? (
                    <tr><td colSpan="7" className="empty-text">No bookings</td></tr>
                  ) : report.room.bookings.map((b) => (
                    <tr key={b._id}>
                      <td>{b.guestName}<br /><small>{b.guestPhone || ''}</small></td>
                      <td>{b.guestIdNumber || '-'}</td>
                      <td>{b.guestAddress || '-'}</td>
                      <td>{b.room?.roomNumber}</td>
                      <td>{b.nights}</td>
                      <td>{formatRs(b.amount)}</td>
                      <td>{b.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="card">
              <h3>Restaurant Orders ({report.restaurant.count})</h3>
              <table className="table">
                <thead><tr><th>Order</th><th>Items</th><th>Total</th><th>Status</th></tr></thead>
                <tbody>
                  {report.restaurant.orders.length === 0 ? (
                    <tr><td colSpan="4" className="empty-text">No orders</td></tr>
                  ) : report.restaurant.orders.map((o) => (
                    <tr key={o._id}>
                      <td>{o.orderNumber}</td>
                      <td>{o.items.map((i) => i.name).join(', ')}</td>
                      <td>{formatRs(o.total)}</td>
                      <td>{o.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="report-footer">
            <p>Generated by Green Key Pvt Hotel Management System</p>
            <p>Report Date: {report.date} | Cash Balance: {formatRs(c.cashBalance)} | Bank Transfers: {formatRs(bankTransfers?.total)} | Pending Bills: {formatRs(pendingBills?.pendingTotal)} | Total Revenue: {formatRs(totalRevenue)}</p>
          </div>
        </div>
      )}
    </div>
  );
}
