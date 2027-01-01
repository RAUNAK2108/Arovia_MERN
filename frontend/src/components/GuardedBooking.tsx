import { Navigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import Booking from '../pages/Booking';

// The booking CTA is already hidden from doctors on the Appointments page
// (they see a queue instead), but that alone doesn't stop someone typing
// /appointments/create directly. This closes that path too.
export default function GuardedBooking() {
  const { user, loading } = useApp();
  if (loading) return <div className="loading-screen"><div className="loader" /></div>;
  if (user?.role === 'DOCTOR') return <Navigate to="/appointments" replace />;
  return <Booking />;
}
