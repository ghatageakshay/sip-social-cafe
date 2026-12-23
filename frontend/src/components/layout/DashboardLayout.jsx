import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { LogOut, Wifi, WifiOff } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

export default function DashboardLayout({ title, roleLabel, navItems, wsConnected = null }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const initials = (user?.full_name || 'FC')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const currentNav = navItems.find((item) => location.pathname.startsWith(item.to))

  return (
    <div className="dash-shell">
      <aside className="dash-sidebar no-print">
        <Link className="brand sidebar-brand" to="/">
          <div className="brand-mark">S</div>
          <div>
            <strong>SIP &amp; SOCIAL</strong>
            <span>{roleLabel}</span>
          </div>
        </Link>

        <nav className="sidebar-nav">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-chip">
            <div className="avatar">{initials}</div>
            <div>
              <strong>{user?.full_name}</strong>
              <span>{user?.role}</span>
            </div>
          </div>
          <button type="button" className="sidebar-logout" onClick={handleLogout}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>

      <div className="dash-main">
        <header className="dash-topbar no-print">
          <div>
            <p className="breadcrumb">SIP &amp; SOCIAL / {roleLabel}</p>
            <h1>{currentNav?.label || title}</h1>
          </div>
          <div className="topbar-actions">
            {wsConnected !== null && (
              <span className={`live-pill ${wsConnected ? 'online' : 'offline'}`}>
                {wsConnected ? <Wifi size={13} /> : <WifiOff size={13} />}
                {wsConnected ? 'Live updates' : 'Reconnecting'}
              </span>
            )}
            <Link to="/" className="btn btn-ghost btn-sm">
              Portal Home
            </Link>
          </div>
        </header>

        <main className="dash-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
