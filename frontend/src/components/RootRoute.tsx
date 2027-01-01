import { Navigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import Home from '../pages/Home';

// "/" is the public marketing page. An authenticated user landing here —
// most often by clicking the logo out of habit — should never see it
// (stale "book an appointment" marketing copy, generic CTAs); they go
// straight to their role-appropriate dashboard instead.
export default function RootRoute() {
  const { user, loading } = useApp();
  if (loading) return <div className="loading-screen"><div className="loader" /></div>;
  if (user) return <Navigate to="/dashboard" replace />;
  return <Home />;
}
