import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Loader from './Loader';
import ErrorState from './ErrorState';

/**
 * Hides pages from signed-out users (and optionally from the wrong roles).
 * NOTE: this is only for a nice UI. Real security is enforced by the Flask API.
 */
export default function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Loader fullPage />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (roles && !roles.includes(user.role)) {
    return <ErrorState title="Access denied" message="You don't have permission to view this page." />;
  }
  return children;
}
