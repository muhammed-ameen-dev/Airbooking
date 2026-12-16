import { Navigate, Outlet, useLocation } from 'react-router-dom';

import LoadingSpinner from '../components/LoadingSpinner';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute() {
  const { isAuthenticated, isApproved, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <LoadingSpinner label="Verifying your session..." />;
  }

  if (!isAuthenticated || !isApproved) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}
