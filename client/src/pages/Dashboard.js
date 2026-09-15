import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import API from '../api';
import { useAuth } from '../context/AuthContext';

function formatRs(amount) {
  return `Rs. ${Number(amount || 0).toLocaleString()}`;
}

export default function Dashboard() {
  const { hotel } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    API.get('/dashboard')
      .then((res) => setData(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loading">Loading dashboard...</div>;
  if (!data) return <div className="alert alert-error">Failed to load dashboard</div>;

  const stats = [
    { label: 'Total Rooms', value: data.rooms.total, icon: '🛏️', color: '#2d6a4f' },
    { label: 'Occupied', value: data.rooms.occupied, icon: '🔴', color: '#e63946' },
    { label: 'Available', value: data.rooms.available, icon: '✅', color: '#40916c' },
    { label: 'Active Employees', value: data.employees, icon: '👥', color: '#1d3557' },
  ];

  const totals = data.businessTotals || {};
  const businessStats = [
    { label: 'Total Room Bookings', value: totals.roomBookings?.count || 0, sub: formatRs(totals.roomBookings?.revenue), icon: '🏨', color: '#2d6a4f' },
    { label: 'Total Restaurant Orders', value: totals.restaurantOrders?.count || 0, sub: formatRs(totals.restaurantOrders?.revenue), icon: '🍽️', color: '#e76f51' },
    { label: 'Total Business Revenue', value: formatRs(totals.totalRevenue), sub: `${totals.totalTransactions || 0} total transactions`, icon: '💰', color: '#b8860b', isMoney: true },
    { label: 'Salary Payments', value: totals.salaryPayments?.count || 0, sub: formatRs(totals.salaryPayments?.total), icon: '💵', color: '#1d3557' },
    { label: 'Salary Advances', value: totals.salaryAdvances?.count || 0, sub: formatRs(totals.salaryAdvances?.total), icon: '💸', color: '#6f42c1' },
    { label: 'Pending Bills', value: totals.pendingBills?.count || 0, sub: formatRs(totals.pendingBills?.total), icon: '⏳', color: '#e9c46a' },
    { label: 'Bank Deposits', value: totals.bankDeposits?.count || 0, sub: formatRs(totals.bankDeposits?.total), icon: '🏦', color: '#084298' },
    { label: 'Cashier Entries', value: totals.cashierTransactions || 0, sub: 'All-time records', icon: '🧾', color: '#40916c' },
    { label: 'Petty Cash Entries', value: totals.pettyCashTransactions || 0, sub: 'All-time records', icon: '🪙', color: '#6c757d' },
    { label: 'Total Employees', value: totals.employees?.total || 0, sub: `${totals.employees?.active || 0} active now`, icon: '👤', color: '#2a9d8f' },
  ];

  const todayStats = [
    { label: 'Opening Cash', value: formatRs(data.today.openingBalance), icon: '🌅' },
    { label: 'Room Bills', value: formatRs(data.today.roomRevenue), icon: '🛏️' },
    { label: 'Restaurant Bills', value: formatRs(data.today.restaurantRevenue), icon: '🍽️' },
    { label: 'Daily Costs', value: formatRs(data.today.dailyCost), icon: '📤' },
    { label: 'Salary Advances', value: formatRs(data.today.salaryAdvance), icon: '💸' },
    { label: 'Bank Deposits', value: formatRs(data.today.bankDeposit), icon: '🏦' },
    { label: `Pending Bills (${data.pendingBills?.count || 0})`, value: formatRs(data.pendingBills?.total), icon: '⏳' },
  ];

  const billTypeLabel = (type) => (type === 'room' ? 'Room' : type === 'restaurant' ? 'Restaurant' : 'Other');

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p className="subtitle">{hotel.name} — Today: {data.date}</p>
        </div>
        <div className="header-actions">
          <Link to="/cashier" className="btn btn-primary">💵 Open Cashier</Link>
          <Link to="/reports" className="btn btn-secondary">📋 Daily Report</Link>
          <Link to="/month-end" className="btn btn-secondary">📅 Month-End Report</Link>
        </div>
      </div>

      <div className="stats-grid">
        {stats.map((s) => (
          <div key={s.label} className="stat-card" style={{ borderTopColor: s.color }}>
            <span className="stat-icon">{s.icon}</span>
            <div>
              <p className="stat-label">{s.label}</p>
              <p className="stat-value">{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      <h2 className="section-title">Total Business Overview</h2>
      <div className="balance-banner business-totals-banner">
        <div>
          <p>Total Revenue</p>
          <h3>{formatRs(totals.totalRevenue)}</h3>
          <small>Rooms + Restaurant (all time)</small>
        </div>
        <div>
          <p>Total Bookings & Orders</p>
          <h3>{totals.totalTransactions || 0}</h3>
          <small>All completed business</small>
        </div>
        <div>
          <p>Outstanding Pending</p>
          <h3>{formatRs(totals.pendingBills?.total)}</h3>
          <small>{totals.pendingBills?.count || 0} bills not collected</small>
        </div>
        <div className="balance-final">
          <p>Total Employees</p>
          <h3>{totals.employees?.total || 0}</h3>
          <small>{totals.employees?.active || 0} active</small>
        </div>
      </div>

      <div className="stats-grid">
        {businessStats.map((s) => (
          <div key={s.label} className="stat-card" style={{ borderTopColor: s.color }}>
            <span className="stat-icon">{s.icon}</span>
            <div>
              <p className="stat-label">{s.label}</p>
              <p className="stat-value">{s.isMoney ? s.value : Number(s.value).toLocaleString()}</p>
              {s.sub && <small className="stat-sub">{s.sub}</small>}
            </div>
          </div>
        ))}
      </div>

      <h2 className="section-title">Today's Cash Summary</h2>
      <div className="stats-grid">
        {todayStats.map((s) => (
          <div
            key={s.label}
            className={`stat-card ${s.icon === '⏳' ? '' : 'income-card'}`}
            style={s.icon === '⏳' ? { borderTopColor: '#e9c46a' } : undefined}
          >
            <span className="stat-icon">{s.icon}</span>
            <div>
              <p className="stat-label">{s.label}</p>
              <p className="stat-value">{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="balance-banner">
        <div>
          <p>Opening Cash</p>
          <h3>{formatRs(data.today.openingBalance)}</h3>
          <small>Start of day</small>
        </div>
        <div>
          <p>Today's Income</p>
          <h3>{formatRs(data.today.dayCashIn)}</h3>
          <small>Rooms + Restaurant</small>
        </div>
        <div>
          <p>Total Cash OUT</p>
          <h3>{formatRs(data.today.totalExpense)}</h3>
          <small>Costs + Advances + Deposits</small>
        </div>
        <div className="balance-final">
          <p>Closing Balance</p>
          <h3>{formatRs(data.today.balance)}</h3>
        </div>
      </div>

      <div className="card">
        <h3>Pending Bills — Not Collected ({data.pendingBills?.count || 0})</h3>
        <p className="breakdown-hint" style={{ marginBottom: '1rem' }}>
          Unpaid bills today — not included in cash balance until collected.
        </p>
        {(!data.pendingBills?.bills || data.pendingBills.bills.length === 0) ? (
          <p className="empty-text">No pending bills today</p>
        ) : (
          <table className="table">
            <thead>
              <tr><th>Type</th><th>Customer</th><th>Description</th><th>Amount</th></tr>
            </thead>
            <tbody>
              {data.pendingBills.bills.map((bill) => (
                <tr key={bill._id} className="row-pending">
                  <td><span className="badge badge-pending">{billTypeLabel(bill.billType)}</span></td>
                  <td>{bill.customerName || '—'}</td>
                  <td>{bill.description}</td>
                  <td className="text-green">{formatRs(bill.amount)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="ledger-total-row">
                <td colSpan="3"><strong>OUTSTANDING</strong></td>
                <td className="text-green"><strong>{formatRs(data.pendingBills?.total)}</strong></td>
              </tr>
            </tfoot>
          </table>
        )}
          <div style={{ marginTop: '1rem' }}>
            <Link to="/pending-bills" className="btn btn-secondary btn-sm">Manage Pending Bills →</Link>
          </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3>Recent Room Bookings ({data.today.roomBookings})</h3>
          {data.recentRoomBookings.length === 0 ? (
            <p className="empty-text">No bookings today</p>
          ) : (
            <table className="table">
              <thead>
                <tr><th>Guest</th><th>Room</th><th>Amount</th></tr>
              </thead>
              <tbody>
                {data.recentRoomBookings.map((b) => (
                  <tr key={b._id}>
                    <td>{b.guestName}</td>
                    <td>{b.room?.roomNumber}</td>
                    <td>{formatRs(b.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="card">
          <h3>Recent Restaurant Orders ({data.today.restaurantOrders})</h3>
          {data.recentRestaurantOrders.length === 0 ? (
            <p className="empty-text">No orders today</p>
          ) : (
            <table className="table">
              <thead>
                <tr><th>Order</th><th>Table</th><th>Total</th></tr>
              </thead>
              <tbody>
                {data.recentRestaurantOrders.map((o) => (
                  <tr key={o._id}>
                    <td>{o.orderNumber}</td>
                    <td>{o.tableNumber || '-'}</td>
                    <td>{formatRs(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
