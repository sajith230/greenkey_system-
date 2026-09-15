import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Employees from './pages/Employees';
import Salary from './pages/Salary';
import Rooms from './pages/Rooms';
import Restaurant from './pages/Restaurant';
import Kot from './pages/Kot';
import DrinkStock from './pages/DrinkStock';
import MealPortions from './pages/MealPortions';
import Loans from './pages/Loans';
import Cashier from './pages/Cashier';
import PettyCash from './pages/PettyCash';
import MadamCash from './pages/MadamCash';
import PendingBills from './pages/PendingBills';
import BankAccount from './pages/BankAccount';
import Reports from './pages/Reports';
import MonthEndReport from './pages/MonthEndReport';
import './App.css';

function PrivateRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-page">Loading...</div>;
  return user ? children : <Navigate to="/login" />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<PrivateRoute><Layout /></PrivateRoute>}>
        <Route index element={<Dashboard />} />
        <Route path="employees" element={<Employees />} />
        <Route path="salary" element={<Salary />} />
        <Route path="loans" element={<Loans />} />
        <Route path="rooms" element={<Rooms />} />
        <Route path="restaurant" element={<Restaurant />} />
        <Route path="kot" element={<Kot />} />
        <Route path="stock" element={<DrinkStock />} />
        <Route path="meal-portions" element={<MealPortions />} />
        <Route path="cashier" element={<Cashier />} />
        <Route path="petty-cash" element={<PettyCash />} />
        <Route path="madam-cash" element={<MadamCash />} />
        <Route path="pending-bills" element={<PendingBills />} />
        <Route path="bank" element={<BankAccount />} />
        <Route path="reports" element={<Reports />} />
        <Route path="month-end" element={<MonthEndReport />} />
      </Route>
    </Routes>
  );
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
