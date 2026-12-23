import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Armchair, ChefHat, ClipboardList, CreditCard, LayoutDashboard, LogOut, Settings, Wifi, WifiOff } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useWebSocket } from '../../hooks/useWebSocket'

const links = [
  { to: '/staff/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/staff/tables', label: 'Table Management', icon: Armchair },
  { to: '/staff/orders', label: 'Orders', icon: ClipboardList },
  { to: '/staff/billing', label: 'Billing', icon: CreditCard },
]

export default function StaffLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const { connected } = useWebSocket('/ws/staff')
  const visibleLinks = user?.role === 'ADMIN' ? [...links, { to: '/kitchen/dashboard', label: 'Kitchen Dashboard', icon: ChefHat }, { to: '/admin/dashboard', label: 'Administration', icon: Settings }] : links
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="brand" to="/">
          <div className="brand-mark">S</div>
          <div><strong>SIP &amp; SOCIAL</strong><span>SIP | SOCIALIZE | SAVOUR</span></div>
        </Link>
        <nav>
          {visibleLinks.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/staff/dashboard'} title={label} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Icon size={18} /> <span>{label}</span>
            </NavLink>
          ))}
          <button className="nav-link muted" onClick={() => { logout(); navigate('/login') }}><LogOut size={18} /> <span>Sign out</span></button>
        </nav>
        <Link className="back-home" to="/">← Guest menu</Link>
      </aside>
      <main className="main-content">
        <header className="topbar">
          <div>
            <p className="breadcrumb">SIP &amp; SOCIAL / {location.pathname.split('/').pop()}</p>
            <h2>{location.pathname.includes('tables') ? 'Table Management' : location.pathname.includes('orders') ? 'Orders' : location.pathname.includes('billing') ? 'Billing' : 'Overview'}</h2>
          </div>
          <div className="topbar-user">
            <span className={`live-pill ${connected ? 'is-live' : ''}`} title={connected ? 'Connected for live updates' : 'Reconnecting'}>
              {connected ? <Wifi size={13} /> : <WifiOff size={13} />}
              {connected ? 'Live' : 'Reconnecting'}
            </span>
            <div className="avatar" title={user?.full_name || 'Team'}>{(user?.full_name || 'FC').split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</div>
          </div>
        </header>
        <Outlet />
      </main>
    </div>
  )
}
