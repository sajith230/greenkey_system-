import { useState, useEffect, useCallback } from 'react';
import API from '../api';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function formatRs(n) {
  return `Rs. ${Number(n || 0).toLocaleString()}`;
}

function formatDateShort(dateStr) {
  const d = new Date(`${dateStr}T12:00:00`);
  return d.toLocaleDateString('en-LK', { day: 'numeric', month: 'short' });
}

function formatLocalDate(dateInput) {
  if (!dateInput) return '—';
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    return new Date(`${dateInput}T12:00:00`).toLocaleDateString('en-LK');
  }
  const d = new Date(dateInput);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).toLocaleDateString('en-LK');
}

export default function MonthEndReport() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(null);

  const fetchReport = useCallback(() => {
    setLoading(true);
    API.get(`/dashboard/monthly-report?month=${month}&year=${year}`)
      .then((res) => setReport(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [month, year]);

  useEffect(() => { fetchReport(); }, [fetchReport]);

  const handlePrint = () => window.print();

  const handleDownloadPdf = async (type) => {
    setPdfLoading(type);
    try {
      const res = await API.get(`/dashboard/monthly-report/pdf?month=${month}&year=${year}&type=${type}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `month_end_report_${type}_${year}-${String(month).padStart(2, '0')}.pdf`;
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

  const s = report?.summary;
  const isProfit = (s?.netProfit || 0) >= 0;
  const years = Array.from({ length: 6 }, (_, i) => now.getFullYear() - i);

  return (
    <div className="month-end-page">
      <div className="page-header">
        <div>
          <h1>Month-End Report</h1>
          <p className="subtitle">Green Key Pvt — Monthly financial overview & performance dashboard</p>
        </div>
        <div className="header-actions">
          <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="date-input">
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>{m}</option>
            ))}
          </select>
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="date-input">
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <button className="btn btn-secondary" onClick={fetchReport} disabled={loading}>
            {loading ? 'Loading...' : '🔄 Refresh'}
          </button>
          <button className="btn btn-secondary" onClick={handlePrint}>🖨️ Print</button>
          <button className="btn btn-primary" onClick={() => handleDownloadPdf('summary')} disabled={!!pdfLoading || loading}>
            {pdfLoading === 'summary' ? 'Generating...' : '📄 Summary PDF'}
          </button>
          <button className="btn btn-primary" onClick={() => handleDownloadPdf('full')} disabled={!!pdfLoading || loading}>
            {pdfLoading === 'full' ? 'Generating...' : '📋 Full PDF'}
          </button>
        </div>
      </div>

      {loading && <div className="loading">Loading month-end report...</div>}

      {report && !loading && s && (
        <div className="report-container month-end-container" id="month-end-report">
          <div className="month-end-hero">
            <div className="month-end-hero-content">
              <p className="month-end-period">{report.period.start} — {report.period.end}</p>
              <h2>{report.monthLabel}</h2>
              <p className="month-end-tagline">Month-End Financial Summary</p>
            </div>
            <div className={`month-end-profit-card ${isProfit ? 'profit-positive' : 'profit-negative'}`}>
              <p>Net Profit</p>
              <h2>{formatRs(s.netProfit)}</h2>
              <span className="profit-badge">{s.profitMargin}% margin</span>
            </div>
          </div>

          <div className="month-end-kpi-grid">
            <div className="month-end-kpi income">
              <span className="kpi-icon">💰</span>
              <div>
                <p>Total Revenue</p>
                <h3>{formatRs(s.totalRevenue)}</h3>
                <small>Cash + Bank transfers</small>
              </div>
            </div>
            <div className="month-end-kpi expense">
              <span className="kpi-icon">📤</span>
              <div>
                <p>Total Expenses</p>
                <h3>{formatRs(s.totalExpenses)}</h3>
                <small>Costs, salary & deposits</small>
              </div>
            </div>
            <div className="month-end-kpi">
              <span className="kpi-icon">📈</span>
              <div>
                <p>Avg. Daily Income</p>
                <h3>{formatRs(s.avgDailyIncome)}</h3>
                <small>{report.period.daysInMonth} days in month</small>
              </div>
            </div>
            <div className="month-end-kpi">
              <span className="kpi-icon">🏦</span>
              <div>
                <p>Bank Transfers</p>
                <h3>{formatRs(s.bankTransfers)}</h3>
                <small>Direct online deposits</small>
              </div>
            </div>
          </div>

          <div className="grid-2">
            <div className="card month-end-card income-panel">
              <h3>💵 Income Breakdown</h3>
              <div className="pl-rows">
                <div className="pl-row">
                  <span>🛏️ Room Revenue</span>
                  <div className="pl-bar-wrap">
                    <div className="pl-bar income" style={{ width: `${s.totalRevenue ? (report.income.room / s.totalRevenue) * 100 : 0}%` }} />
                  </div>
                  <strong>{formatRs(report.income.room)}</strong>
                </div>
                <div className="pl-row">
                  <span>🍽️ Restaurant Revenue</span>
                  <div className="pl-bar-wrap">
                    <div className="pl-bar income" style={{ width: `${s.totalRevenue ? (report.income.restaurant / s.totalRevenue) * 100 : 0}%` }} />
                  </div>
                  <strong>{formatRs(report.income.restaurant)}</strong>
                </div>
                <div className="pl-row">
                  <span>➕ Other Income</span>
                  <div className="pl-bar-wrap">
                    <div className="pl-bar income" style={{ width: `${s.totalRevenue ? (report.income.other / s.totalRevenue) * 100 : 0}%` }} />
                  </div>
                  <strong>{formatRs(report.income.other)}</strong>
                </div>
                <div className="pl-row">
                  <span>🏦 Online Bank Transfers</span>
                  <div className="pl-bar-wrap">
                    <div className="pl-bar bank" style={{ width: `${s.totalRevenue ? (s.bankTransfers / s.totalRevenue) * 100 : 0}%` }} />
                  </div>
                  <strong>{formatRs(s.bankTransfers)}</strong>
                </div>
                <div className="pl-row total">
                  <span>Total Revenue</span>
                  <strong className="text-green">{formatRs(s.totalRevenue)}</strong>
                </div>
              </div>
            </div>

            <div className="card month-end-card expense-panel">
              <h3>📤 Expense Breakdown</h3>
              <div className="pl-rows">
                <div className="pl-row">
                  <span>🧾 Daily Costs</span>
                  <div className="pl-bar-wrap">
                    <div className="pl-bar expense" style={{ width: `${s.totalExpenses ? (report.expenses.dailyCost / s.totalExpenses) * 100 : 0}%` }} />
                  </div>
                  <strong>{formatRs(report.expenses.dailyCost)}</strong>
                </div>
                <div className="pl-row">
                  <span>💸 Salary Advances</span>
                  <div className="pl-bar-wrap">
                    <div className="pl-bar expense" style={{ width: `${s.totalExpenses ? (report.expenses.salaryAdvance / s.totalExpenses) * 100 : 0}%` }} />
                  </div>
                  <strong>{formatRs(report.expenses.salaryAdvance)}</strong>
                </div>
                <div className="pl-row">
                  <span>💰 Salary Payments</span>
                  <div className="pl-bar-wrap">
                    <div className="pl-bar expense" style={{ width: `${s.totalExpenses ? (report.expenses.salaryPayment / s.totalExpenses) * 100 : 0}%` }} />
                  </div>
                  <strong>{formatRs(report.expenses.salaryPayment)}</strong>
                </div>
                <div className="pl-row">
                  <span>🏦 Bank Deposits</span>
                  <div className="pl-bar-wrap">
                    <div className="pl-bar expense" style={{ width: `${s.totalExpenses ? (report.expenses.bankDeposit / s.totalExpenses) * 100 : 0}%` }} />
                  </div>
                  <strong>{formatRs(report.expenses.bankDeposit)}</strong>
                </div>
                <div className="pl-row total">
                  <span>Total Expenses</span>
                  <strong className="text-red">{formatRs(s.totalExpenses)}</strong>
                </div>
              </div>
            </div>
          </div>

          <div className="month-end-highlights">
            <div className="highlight-card">
              <p>Best Income Day</p>
              <h4>{formatDateShort(report.highlights.bestIncomeDay.date)}</h4>
              <span>{formatRs(report.highlights.bestIncomeDay.totalIncome)}</span>
            </div>
            <div className="highlight-card">
              <p>Busiest Room Day</p>
              <h4>{formatDateShort(report.highlights.busiestRoomDay.date)}</h4>
              <span>{report.highlights.busiestRoomDay.roomBookings} bookings</span>
            </div>
            <div className="highlight-card">
              <p>Busiest Restaurant Day</p>
              <h4>{formatDateShort(report.highlights.busiestRestaurantDay.date)}</h4>
              <span>{report.highlights.busiestRestaurantDay.restaurantOrders} orders</span>
            </div>
            <div className="highlight-card">
              <p>Room Occupancy</p>
              <h4>{report.rooms.occupancyRate}%</h4>
              <span>{report.rooms.nights} nights booked</span>
            </div>
          </div>

          <div className="card month-end-chart-card">
            <h3>📊 Daily Income Trend</h3>
            <p className="breakdown-hint">Cash income per day — hover bars for details</p>
            <div className="month-chart">
              {report.dailyTrend.map((day) => {
                const height = report.chart.maxDailyIncome
                  ? Math.max(4, (day.totalIncome / report.chart.maxDailyIncome) * 100)
                  : 4;
                return (
                  <div key={day.date} className="chart-bar-col" title={`${day.date}: ${formatRs(day.totalIncome)}`}>
                    <div className="chart-bar-stack">
                      <div
                        className="chart-bar-fill"
                        style={{ height: `${height}%` }}
                      />
                    </div>
                    <span className="chart-bar-label">{day.day}</span>
                  </div>
                );
              })}
            </div>
            <div className="chart-legend">
              <span><i className="legend-dot income" /> Daily cash income</span>
              <span>Peak: {formatRs(report.highlights.bestIncomeDay.totalIncome)} on {formatDateShort(report.highlights.bestIncomeDay.date)}</span>
            </div>
          </div>

          <h3 className="section-title">Operations Summary</h3>
          <div className="stats-grid">
            <div className="stat-card income-card">
              <span className="stat-icon">🛏️</span>
              <div>
                <p className="stat-label">Room Bookings</p>
                <p className="stat-value">{report.rooms.bookings}</p>
                <small>{formatRs(report.rooms.revenue)} revenue</small>
              </div>
            </div>
            <div className="stat-card income-card">
              <span className="stat-icon">🍽️</span>
              <div>
                <p className="stat-label">Restaurant Orders</p>
                <p className="stat-value">{report.restaurant.orders}</p>
                <small>Avg {formatRs(report.restaurant.avgOrderValue)}</small>
              </div>
            </div>
            <div className="stat-card" style={{ borderTopColor: '#9d4edd' }}>
              <span className="stat-icon">💸</span>
              <div>
                <p className="stat-label">Salary Advances</p>
                <p className="stat-value">{report.salary.advances.count}</p>
                <small>{formatRs(report.salary.advances.total)}</small>
              </div>
            </div>
            <div className="stat-card" style={{ borderTopColor: '#1d3557' }}>
              <span className="stat-icon">💰</span>
              <div>
                <p className="stat-label">Salary Paid</p>
                <p className="stat-value">{report.salary.payments.count}</p>
                <small>{formatRs(report.salary.payments.total)}</small>
              </div>
            </div>
            <div className="stat-card" style={{ borderTopColor: '#e9c46a' }}>
              <span className="stat-icon">⏳</span>
              <div>
                <p className="stat-label">Pending Bills</p>
                <p className="stat-value">{report.pendingBills.outstanding}</p>
                <small>{formatRs(report.pendingBills.outstandingTotal)} outstanding</small>
              </div>
            </div>
            <div className="stat-card" style={{ borderTopColor: '#457b9d' }}>
              <span className="stat-icon">🏦</span>
              <div>
                <p className="stat-label">Bank Net Flow</p>
                <p className="stat-value">{formatRs(report.bank.netBankFlow)}</p>
                <small>{report.bank.directDeposits.count} deposits, {report.bank.checks.count} checks</small>
              </div>
            </div>
          </div>

          <div className="balance-banner month-end-banner">
            <div>
              <p>Cash Income</p>
              <h3>{formatRs(s.cashIncome)}</h3>
            </div>
            <div>
              <p>Bank Transfers</p>
              <h3>{formatRs(s.bankTransfers)}</h3>
            </div>
            <div>
              <p>Total Expenses</p>
              <h3>{formatRs(s.totalExpenses)}</h3>
            </div>
            <div className="balance-final">
              <p>Net Profit</p>
              <h3>{formatRs(s.netProfit)}</h3>
            </div>
          </div>

          <div className="card">
            <h3>Daily Breakdown — {report.monthLabel}</h3>
            <div className="table-scroll">
              <table className="table month-daily-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Rooms</th>
                    <th>Restaurant</th>
                    <th>Income</th>
                    <th>Expenses</th>
                    <th>Net</th>
                    <th>Bookings</th>
                    <th>Orders</th>
                  </tr>
                </thead>
                <tbody>
                  {report.dailyTrend.map((day) => (
                    <tr key={day.date} className={day.totalIncome > 0 ? 'row-active' : ''}>
                      <td>{formatDateShort(day.date)}</td>
                      <td>{formatRs(day.roomRevenue)}</td>
                      <td>{formatRs(day.restaurantRevenue)}</td>
                      <td className="text-green">{formatRs(day.totalIncome)}</td>
                      <td className="text-red">{formatRs(day.totalExpense)}</td>
                      <td className={day.netCash >= 0 ? 'text-green' : 'text-red'}>{formatRs(day.netCash)}</td>
                      <td>{day.roomBookings}</td>
                      <td>{day.restaurantOrders}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="ledger-total-row">
                    <td><strong>MONTH TOTAL</strong></td>
                    <td><strong>{formatRs(report.income.room)}</strong></td>
                    <td><strong>{formatRs(report.income.restaurant)}</strong></td>
                    <td className="text-green"><strong>{formatRs(s.cashIncome)}</strong></td>
                    <td className="text-red"><strong>{formatRs(s.totalExpenses)}</strong></td>
                    <td className={isProfit ? 'text-green' : 'text-red'}><strong>{formatRs(s.netProfit)}</strong></td>
                    <td><strong>{report.rooms.bookings}</strong></td>
                    <td><strong>{report.restaurant.orders}</strong></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {report.salary.advances.count > 0 && (
            <div className="card">
              <h3>Salary Advances — {report.monthLabel} ({report.salary.advances.count})</h3>
              <p className="breakdown-hint" style={{ marginBottom: '1rem' }}>
                Advances are recorded on the date money was given. This date may differ from the final salary payment date.
              </p>
              <table className="table">
                <thead>
                  <tr><th>Advance Date</th><th>Employee</th><th>Position</th><th>Paid By</th><th>Note</th><th>Amount</th></tr>
                </thead>
                <tbody>
                  {report.salary.advances.items.map((a) => (
                    <tr key={a._id}>
                      <td><strong>{formatLocalDate(a.date)}</strong></td>
                      <td>{a.employee?.name}</td>
                      <td>{a.employee?.position}</td>
                      <td>{a.paidBy === 'owner' ? 'Owner' : 'Cashier'}</td>
                      <td>{a.note || '—'}</td>
                      <td className="text-red">{formatRs(a.amount)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="ledger-total-row">
                    <td colSpan="5"><strong>TOTAL ADVANCES</strong></td>
                    <td className="text-red"><strong>{formatRs(report.salary.advances.total)}</strong></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          {report.salary.payments.count > 0 && (
            <div className="card">
              <h3>Salary Payments — {report.monthLabel} ({report.salary.payments.count})</h3>
              <p className="breakdown-hint" style={{ marginBottom: '1rem' }}>
                &quot;Paid Date&quot; is when final salary was paid. Advances listed above were already deducted from the net amount.
              </p>
              <table className="table">
                <thead>
                  <tr><th>Employee</th><th>Position</th><th>Basic</th><th>Advances Deducted</th><th>Net Paid</th><th>Paid Date</th></tr>
                </thead>
                <tbody>
                  {report.salary.payments.items.map((p) => (
                    <tr key={p._id}>
                      <td><strong>{p.employee?.name}</strong></td>
                      <td>{p.employee?.position}</td>
                      <td>{formatRs(p.basicSalary)}</td>
                      <td className="text-red">{formatRs(p.totalAdvances)}</td>
                      <td className="text-green">{formatRs(p.netSalary)}</td>
                      <td>{formatLocalDate(p.paidDate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="report-footer">
            <p>Generated by Green Key Pvt Hotel Management System</p>
            <p>
              {report.monthLabel} | Revenue: {formatRs(s.totalRevenue)} | Expenses: {formatRs(s.totalExpenses)} | Net Profit: {formatRs(s.netProfit)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
