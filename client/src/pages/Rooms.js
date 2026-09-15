import { useState, useEffect, useMemo } from 'react';
import API from '../api';

function formatRs(n) {
  return `Rs. ${Number(n || 0).toLocaleString()}`;
}

function toDateInput(value) {
  if (!value) return '';
  return new Date(value).toISOString().slice(0, 10);
}

const ROOM_TYPES = ['VIP', 'Family', 'Standard'];

const emptyBookingForm = {
  room: '',
  guestName: '',
  guestIdNumber: '',
  guestAddress: '',
  guestPhone: '',
  checkIn: '',
  checkOut: '',
  manualAmount: '',
  paymentMethod: 'cash',
  note: '',
};

const paymentLabel = (method) => {
  if (method === 'online' || method === 'bank') return 'Online';
  if (method === 'card') return 'Card';
  return 'Cash';
};

export default function Rooms() {
  const [rooms, setRooms] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [showRoomForm, setShowRoomForm] = useState(false);
  const [showBookingForm, setShowBookingForm] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [editingBooking, setEditingBooking] = useState(null);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [roomForm, setRoomForm] = useState({ roomNumber: '', type: 'Standard' });
  const [bookingForm, setBookingForm] = useState(emptyBookingForm);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('success');

  const fetchData = () => {
    API.get('/rooms').then((res) => setRooms(res.data));
    API.get('/rooms/bookings/all').then((res) => setBookings(res.data));
  };

  useEffect(() => { fetchData(); }, []);

  const selectedRoom = rooms.find((r) => r._id === bookingForm.room);

  const bookingPreview = useMemo(() => {
    const amount = Number(bookingForm.manualAmount);
    if (!bookingForm.checkIn || !bookingForm.checkOut) {
      return { nights: 0, amount: amount || 0 };
    }
    const checkIn = new Date(bookingForm.checkIn);
    const checkOut = new Date(bookingForm.checkOut);
    const nights = Math.ceil((checkOut - checkIn) / (1000 * 60 * 60 * 24));
    if (nights <= 0) return { nights: 0, amount: amount || 0 };
    return { nights, amount: amount || 0 };
  }, [bookingForm.checkIn, bookingForm.checkOut, bookingForm.manualAmount]);

  const handleAddRoom = async (e) => {
    e.preventDefault();
    await API.post('/rooms', { ...roomForm, pricePerNight: 0 });
    setMessage('Room added!');
    setMessageType('success');
    setShowRoomForm(false);
    setRoomForm({ roomNumber: '', type: 'Standard' });
    fetchData();
  };

  const handleEditRoom = async (e) => {
    e.preventDefault();
    await API.put(`/rooms/${editingRoom._id}`, { type: editingRoom.type });
    setMessage('Room updated!');
    setMessageType('success');
    setEditingRoom(null);
    fetchData();
  };

  const handleBooking = async (e) => {
    e.preventDefault();
    if (bookingPreview.nights <= 0) {
      setMessage('Check-out must be after check-in');
      setMessageType('error');
      return;
    }
    const amount = Number(bookingForm.manualAmount);
    if (!amount || amount <= 0) {
      setMessage('Enter the room bill amount manually');
      setMessageType('error');
      return;
    }

    const pricePerNight = bookingPreview.nights > 0 ? amount / bookingPreview.nights : amount;

    const bookingData = {
      ...bookingForm,
      nights: bookingPreview.nights,
      pricePerNight,
      amount,
      checkIn: new Date(bookingForm.checkIn),
      checkOut: new Date(bookingForm.checkOut),
    };

    if (editingBooking) {
      await API.put(`/rooms/bookings/${editingBooking._id}`, bookingData);
    } else {
      await API.post('/rooms/bookings', bookingData);
    }
    setMessage(editingBooking
      ? `Booking updated! ${formatRs(amount)}`
      : `Booking created! ${formatRs(amount)} — room record updated (cashier not affected).`);
    setMessageType('success');
    setShowBookingForm(false);
    setEditingBooking(null);
    setBookingForm(emptyBookingForm);
    fetchData();
  };

  const openNewBooking = () => {
    setEditingBooking(null);
    setBookingForm(emptyBookingForm);
    setShowBookingForm(true);
  };

  const startEditingBooking = (booking) => {
    setEditingBooking(booking);
    setSelectedBooking(null);
    setBookingForm({
      room: booking.room?._id || booking.room || '',
      guestName: booking.guestName || '',
      guestIdNumber: booking.guestIdNumber || '',
      guestAddress: booking.guestAddress || '',
      guestPhone: booking.guestPhone || '',
      checkIn: toDateInput(booking.checkIn),
      checkOut: toDateInput(booking.checkOut),
      manualAmount: String(booking.amount || ''),
      paymentMethod: booking.paymentMethod || 'cash',
      note: booking.note || '',
    });
    setShowBookingForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeBookingForm = () => {
    setShowBookingForm(false);
    setEditingBooking(null);
    setBookingForm(emptyBookingForm);
  };

  const handleCheckout = async (id) => {
    await API.put(`/rooms/bookings/${id}/checkout`);
    setMessage('Guest checked out!');
    setMessageType('success');
    fetchData();
  };

  const handleDeleteBooking = async (id) => {
    if (!window.confirm('Delete this booking? This cannot be undone.')) return;
    try {
      await API.delete(`/rooms/bookings/${id}`);
      setMessage('Booking deleted!');
      setMessageType('success');
      fetchData();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Error deleting booking. Restart the server if this keeps failing.');
      setMessageType('error');
    }
  };

  const statusColor = { available: '#40916c', occupied: '#e63946', maintenance: '#f4a261' };
  const typeColor = { VIP: '#9d4edd', Family: '#2d6a4f', Standard: '#1d3557' };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Room Management</h1>
          <p className="subtitle">5 rooms — 2 VIP, 1 Family, 2 Standard — enter bill amount manually</p>
        </div>
        <div className="header-actions">
          <button className="btn btn-secondary" onClick={() => setShowRoomForm(!showRoomForm)}>+ Add Room</button>
          <button className="btn btn-primary" onClick={openNewBooking}>+ New Booking</button>
        </div>
      </div>

      {message && <div className={`alert alert-${messageType}`} onClick={() => setMessage('')}>{message}</div>}

      {showRoomForm && (
        <div className="card form-card">
          <h3>Add Room</h3>
          <form onSubmit={handleAddRoom} className="form-grid">
            <div className="form-group">
              <label>Room Number</label>
              <input value={roomForm.roomNumber} onChange={(e) => setRoomForm({ ...roomForm, roomNumber: e.target.value })} required placeholder="e.g. VIP 1" />
            </div>
            <div className="form-group">
              <label>Room Type</label>
              <select value={roomForm.type} onChange={(e) => setRoomForm({ ...roomForm, type: e.target.value })}>
                {ROOM_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="form-actions"><button type="submit" className="btn btn-primary">Save Room</button></div>
          </form>
        </div>
      )}

      {editingRoom && (
        <div className="card form-card">
          <h3>Edit Room — {editingRoom.roomNumber}</h3>
          <form onSubmit={handleEditRoom} className="form-grid">
            <div className="form-group">
              <label>Room Type</label>
              <select value={editingRoom.type} onChange={(e) => setEditingRoom({ ...editingRoom, type: e.target.value })}>
                {ROOM_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary">Update Room</button>
              <button type="button" className="btn btn-secondary" onClick={() => setEditingRoom(null)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {showBookingForm && (
        <div className="card form-card">
          <h3>{editingBooking ? `Edit Booking — ${editingBooking.guestName}` : 'New Guest Booking'}</h3>
          <form onSubmit={handleBooking} className="form-grid">
            <div className="form-group">
              <label>Room *</label>
              <select value={bookingForm.room} onChange={(e) => setBookingForm({ ...bookingForm, room: e.target.value })} required>
                <option value="">Select Room</option>
                {rooms.filter((r) => r.status === 'available' || r._id === bookingForm.room).map((r) => (
                  <option key={r._id} value={r._id}>{r.roomNumber} — {r.type}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Room Bill Amount (Rs.) *</label>
              <input
                type="number"
                value={bookingForm.manualAmount}
                onChange={(e) => setBookingForm({ ...bookingForm, manualAmount: e.target.value })}
                required
                min="1"
                placeholder="Type total bill amount manually"
              />
            </div>
            <div className="form-group">
              <label>Guest Name *</label>
              <input value={bookingForm.guestName} onChange={(e) => setBookingForm({ ...bookingForm, guestName: e.target.value })} required placeholder="Full name" />
            </div>
            <div className="form-group">
              <label>ID Number (NIC / Passport) *</label>
              <input value={bookingForm.guestIdNumber} onChange={(e) => setBookingForm({ ...bookingForm, guestIdNumber: e.target.value })} required placeholder="e.g. 199012345678" />
            </div>
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label>Address *</label>
              <input value={bookingForm.guestAddress} onChange={(e) => setBookingForm({ ...bookingForm, guestAddress: e.target.value })} required placeholder="Guest home address" />
            </div>
            <div className="form-group">
              <label>Phone</label>
              <input value={bookingForm.guestPhone} onChange={(e) => setBookingForm({ ...bookingForm, guestPhone: e.target.value })} placeholder="0771234567" />
            </div>
            <div className="form-group">
              <label>Check In *</label>
              <input type="date" value={bookingForm.checkIn} onChange={(e) => setBookingForm({ ...bookingForm, checkIn: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>Check Out *</label>
              <input type="date" value={bookingForm.checkOut} onChange={(e) => setBookingForm({ ...bookingForm, checkOut: e.target.value })} required />
            </div>
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label>Payment Method *</label>
              <div className="cashier-actions" style={{ marginTop: 8 }}>
                <button
                  type="button"
                  className={`cashier-action-btn ${bookingForm.paymentMethod === 'cash' ? 'active' : ''}`}
                  onClick={() => setBookingForm({ ...bookingForm, paymentMethod: 'cash' })}
                >
                  <span>💵</span> Cash
                </button>
                <button
                  type="button"
                  className={`cashier-action-btn ${bookingForm.paymentMethod === 'online' ? 'active' : ''}`}
                  onClick={() => setBookingForm({ ...bookingForm, paymentMethod: 'online' })}
                >
                  <span>🏦</span> Online Payment
                </button>
              </div>
              <small className="breakdown-hint" style={{ display: 'block', marginTop: 8 }}>
                Payment method is for booking records only. To record income, add a room bill on the Cashier page.
              </small>
            </div>
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label>Note (optional)</label>
              <input value={bookingForm.note} onChange={(e) => setBookingForm({ ...bookingForm, note: e.target.value })} placeholder="Any special note" />
            </div>

            {selectedRoom && bookingPreview.nights > 0 && bookingPreview.amount > 0 && (
              <div className="booking-price-preview" style={{ gridColumn: '1 / -1' }}>
                <div>
                  <span>{selectedRoom.roomNumber} ({selectedRoom.type}) — {bookingPreview.nights} night(s)</span>
                  <strong>{formatRs(bookingPreview.amount)}</strong>
                </div>
                <small>Booking record only — use Cashier to record room bill payments.</small>
              </div>
            )}

            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={bookingPreview.nights <= 0 || bookingPreview.amount <= 0}>
                {editingBooking ? 'Update Booking' : 'Create Booking'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={closeBookingForm}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div className="room-grid">
        {rooms.map((room) => (
          <div key={room._id} className="room-card" style={{ borderLeftColor: typeColor[room.type] || statusColor[room.status] }}>
            <div className="room-number">{room.roomNumber}</div>
            <div className="room-type">{room.type}</div>
            <span className={`badge badge-${room.status}`}>{room.status}</span>
            <button className="btn btn-sm btn-secondary room-edit-btn" onClick={() => setEditingRoom({ ...room })}>Edit</button>
          </div>
        ))}
      </div>

      <div className="card" style={{ marginTop: 24 }}>
        <h3>All Bookings</h3>
        {selectedBooking && (
          <div style={{ marginBottom: 18, padding: 18, background: '#f8f9fa', border: '1px solid #e9ecef', borderRadius: 10 }}>
            <div className="form-grid" style={{ width: '100%' }}>
              <div><small>Guest</small><br /><strong>{selectedBooking.guestName}</strong></div>
              <div><small>Phone</small><br /><strong>{selectedBooking.guestPhone || '-'}</strong></div>
              <div><small>ID Number</small><br /><strong>{selectedBooking.guestIdNumber || '-'}</strong></div>
              <div><small>Address</small><br /><strong>{selectedBooking.guestAddress || '-'}</strong></div>
              <div><small>Room</small><br /><strong>{selectedBooking.room?.roomNumber} — {selectedBooking.room?.type}</strong></div>
              <div><small>Stay</small><br /><strong>{new Date(selectedBooking.checkIn).toLocaleDateString()} to {new Date(selectedBooking.checkOut).toLocaleDateString()}</strong></div>
              <div><small>Nights</small><br /><strong>{selectedBooking.nights}</strong></div>
              <div><small>Amount</small><br /><strong>{formatRs(selectedBooking.amount)}</strong></div>
              <div><small>Payment</small><br /><strong>{paymentLabel(selectedBooking.paymentMethod)}</strong></div>
              <div><small>Status</small><br /><strong>{selectedBooking.status}</strong></div>
              <div style={{ gridColumn: '1 / -1' }}><small>Note</small><br /><strong>{selectedBooking.note || '-'}</strong></div>
            </div>
            <button className="btn btn-sm btn-secondary" style={{ marginTop: 16 }} onClick={() => setSelectedBooking(null)}>Close</button>
          </div>
        )}
        <table className="table">
          <thead>
            <tr><th>Guest</th><th>ID No.</th><th>Address</th><th>Room</th><th>Check In</th><th>Check Out</th><th>Nights</th><th>Amount</th><th>Payment</th><th>Status</th><th>Action</th></tr>
          </thead>
          <tbody>
            {bookings.length === 0 ? (
              <tr><td colSpan="11" className="empty-text">No bookings yet</td></tr>
            ) : bookings.map((b) => (
              <tr key={b._id}>
                <td>{b.guestName}<br /><small>{b.guestPhone || '-'}</small></td>
                <td>{b.guestIdNumber || '-'}</td>
                <td>{b.guestAddress || '-'}</td>
                <td>{b.room?.roomNumber}<br /><small>{b.room?.type}</small></td>
                <td>{new Date(b.checkIn).toLocaleDateString()}</td>
                <td>{new Date(b.checkOut).toLocaleDateString()}</td>
                <td>{b.nights}</td>
                <td>{formatRs(b.amount)}</td>
                <td>
                  <span className={`badge ${b.paymentMethod === 'online' || b.paymentMethod === 'bank' ? 'badge-pending' : 'badge-available'}`}>
                    {paymentLabel(b.paymentMethod)}
                  </span>
                </td>
                <td><span className={`badge badge-${b.status}`}>{b.status}</span></td>
                <td className="action-cell">
                  <button className="btn btn-sm btn-secondary" onClick={() => setSelectedBooking(b)}>View</button>
                  <button className="btn btn-sm btn-secondary" onClick={() => startEditingBooking(b)}>Edit</button>
                  {b.status === 'active' && (
                    <button className="btn btn-sm btn-primary" onClick={() => handleCheckout(b._id)}>Check Out</button>
                  )}
                  <button className="btn btn-sm btn-danger" onClick={() => handleDeleteBooking(b._id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
