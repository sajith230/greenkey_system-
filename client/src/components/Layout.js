import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Layout.css';

const navItems = [
  { to: '/', label: 'Dashboard', icon: '📊' },
  { to: '/rooms', label: 'Rooms', icon: '🛏️' },
  { to: '/restaurant', label: 'Restaurant', icon: '🍽️' },
  { to: '/kot', label: 'KOT', icon: '🧾' },
  { to: '/stock', label: 'Drinks', icon: '🥤' },
  { to: '/meal-portions', label: 'Meal Portion', icon: '🍲' },
  { to: '/employees', label: 'Employees', icon: '👥' },
  { to: '/salary', label: 'Salary', icon: '💰' },
  { to: '/loans', label: 'Loans', icon: '🏦' },
  { to: '/cashier', label: 'Cashier', icon: '💵' },
  { to: '/madam-cash', label: 'Madam Cash', icon: '💸' },
  { to: '/petty-cash', label: 'Petty Cash', icon: '🪙' },
  { to: '/pending-bills', label: 'Pending Bills', icon: '⏳' },
  { to: '/bank', label: 'Bank Account', icon: '🏦' },
  { to: '/reports', label: 'Daily Report', icon: '📋' },
  { to: '/month-end', label: 'Month-End Report', icon: '📅' },
];

export default function Layout() {
  const { user, hotel, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="sidebar-header">
          <img className="logo-icon" src="/greenkey-logo.png" alt="Green Key logo" />
          <div>
            <h2>{hotel.name}</h2>
            <p>Tel: {hotel.phone}</p>
          </div>
        </div>
        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="user-info">
            <span className="user-avatar">👤</span>
            <span>{user?.username}</span>
          </div>
          <button className="btn-logout" onClick={handleLogout}>Logout</button>
        </div>
      </aside>
      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}
