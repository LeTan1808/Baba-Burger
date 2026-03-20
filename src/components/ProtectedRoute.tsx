import { Navigate, Outlet, useLocation } from 'react-router-dom';

export default function ProtectedRoute() {
  const token = sessionStorage.getItem('admin_token');
  const role = sessionStorage.getItem('admin_role') || 'admin';
  const location = useLocation();

  if (!token) {
    return <Navigate to="/admin/login" replace />;
  }

  // Restrict 'order' role from accessing menu and settings
  if (role === 'order') {
    const restrictedPaths = ['/admin/menu', '/admin/settings'];
    if (restrictedPaths.includes(location.pathname)) {
      return <Navigate to="/admin" replace />;
    }
  }

  return <Outlet />;
}
