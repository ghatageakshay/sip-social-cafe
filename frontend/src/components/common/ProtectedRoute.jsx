import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import BrandLoader from './BrandLoader'

export default function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return <BrandLoader message="Verifying your session…" />
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const fallback = user.role === 'KITCHEN' ? '/kitchen/dashboard' : user.role === 'ADMIN' ? '/admin/dashboard' : '/staff/dashboard'
    return <Navigate to={fallback} replace />
  }

  return children
}
