import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { ErrorMessage, Loading } from './Feedback.jsx';

export default function RequireAuth() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <Loading label="Checking your session…" />;
  if (status === 'error') {
    return <ErrorMessage>Unable to check your sign-in status. Please reload the page.</ErrorMessage>;
  }
  if (status !== 'authenticated') {
    return <Navigate to="/signin" replace state={{ from: location }} />;
  }
  return <Outlet />;
}
