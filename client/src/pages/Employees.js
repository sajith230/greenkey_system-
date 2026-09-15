import { useState, useEffect } from 'react';
import API from '../api';

async function downloadAppointmentLetter(employeeId, employeeName) {
  const token = localStorage.getItem('token');
  const res = await fetch(`/api/employees/${employeeId}/appointment-letter/pdf`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Failed to generate appointment letter');
  const blob = await res.blob();
  const safeName = (employeeName || 'employee').replace(/\s+/g, '_');
  const blobUrl = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = `appointment_letter_${safeName}.pdf`;
  a.click();
  window.URL.revokeObjectURL(blobUrl);
}

export default function Employees() {
  const [employees, setEmployees] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: '', position: '', phone: '', nic: '', basicSalary: '', joinDate: '', probationPeriodMonths: '6',
  });
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [downloadingId, setDownloadingId] = useState(null);

  const fetchEmployees = () => {
    API.get('/employees')
      .then((res) => setEmployees(res.data.filter((e) => e.isActive !== false)))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchEmployees(); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await API.post('/employees', {
        ...form,
        basicSalary: Number(form.basicSalary),
        probationPeriodMonths: Number(form.probationPeriodMonths) || 6,
        joinDate: form.joinDate || new Date(),
      });
      setMessage('Employee added successfully! Appointment letter downloaded.');
      setForm({ name: '', position: '', phone: '', nic: '', basicSalary: '', joinDate: '', probationPeriodMonths: '6' });
      setShowForm(false);
      fetchEmployees();
      try {
        await downloadAppointmentLetter(res.data._id, res.data.name);
      } catch {
        setMessage('Employee added, but appointment letter download failed. Use the letter button in the table.');
      }
    } catch (err) {
      setMessage(err.response?.data?.message || 'Error adding employee');
    }
  };

  const handleDownloadLetter = async (emp) => {
    setDownloadingId(emp._id);
    try {
      await downloadAppointmentLetter(emp._id, emp.name);
      setMessage(`Appointment letter downloaded for ${emp.name}.`);
    } catch {
      setMessage('Failed to generate appointment letter. Please try again.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Deactivate this employee?')) return;
    await API.delete(`/employees/${id}`);
    fetchEmployees();
  };

  if (loading) return <div className="loading">Loading...</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Employees</h1>
          <p className="subtitle">Manage hotel staff and salaries</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : '+ Add Employee'}
        </button>
      </div>

      {message && <div className="alert alert-success">{message}</div>}

      {showForm && (
        <div className="card form-card">
          <h3>Add New Employee</h3>
          <p className="subtitle" style={{ marginBottom: 16 }}>
            An appointment letter PDF will be generated automatically when you save.
          </p>
          <form onSubmit={handleSubmit} className="form-grid">
            <div className="form-group">
              <label>Full Name *</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>Position *</label>
              <input value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} required placeholder="e.g. Receptionist" />
            </div>
            <div className="form-group">
              <label>Phone</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="form-group">
              <label>NIC</label>
              <input value={form.nic} onChange={(e) => setForm({ ...form, nic: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Basic Salary (Rs.) *</label>
              <input type="number" value={form.basicSalary} onChange={(e) => setForm({ ...form, basicSalary: e.target.value })} required min="0" />
            </div>
            <div className="form-group">
              <label>Join Date</label>
              <input type="date" value={form.joinDate} onChange={(e) => setForm({ ...form, joinDate: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Probation Period (Months) *</label>
              <select
                value={form.probationPeriodMonths}
                onChange={(e) => setForm({ ...form, probationPeriodMonths: e.target.value })}
                required
              >
                <option value="1">1 Month</option>
                <option value="3">3 Months</option>
                <option value="6">6 Months</option>
                <option value="12">12 Months</option>
              </select>
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary">Save Employee &amp; Generate Letter</button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>Name</th><th>Position</th><th>Phone</th><th>Basic Salary</th><th>Join Date</th><th>Probation</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {employees.length === 0 ? (
              <tr><td colSpan="7" className="empty-text">No employees yet. Add your first employee.</td></tr>
            ) : employees.map((emp) => (
              <tr key={emp._id}>
                <td><strong>{emp.name}</strong></td>
                <td>{emp.position}</td>
                <td>{emp.phone || '-'}</td>
                <td>Rs. {emp.basicSalary.toLocaleString()}</td>
                <td>{new Date(emp.joinDate).toLocaleDateString()}</td>
                <td>{emp.probationPeriodMonths || 6} month(s)</td>
                <td>
                  <button
                    className="btn btn-sm btn-primary"
                    style={{ marginRight: 8 }}
                    onClick={() => handleDownloadLetter(emp)}
                    disabled={downloadingId === emp._id}
                  >
                    {downloadingId === emp._id ? 'Generating...' : 'Appointment Letter'}
                  </button>
                  <button className="btn btn-sm btn-danger" onClick={() => handleDelete(emp._id)}>Remove</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
