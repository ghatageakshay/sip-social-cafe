import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { extractErrorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const user = await login(email, password)
      const home = user.role === 'KITCHEN' ? '/kitchen/dashboard' : user.role === 'ADMIN' ? '/admin/dashboard' : '/staff/dashboard'
      navigate(location.state?.from || home, { replace: true })
    } catch (err) {
      setError(extractErrorMessage(err, 'Login failed. Check your details and try again.'))
    } finally { setBusy(false) }
  }

  return (
    <main className="customer login-page">
      <section className="login-stage">
        <aside className="login-aside">
          <p className="eyebrow">Floor, kitchen, admin</p>
          <h2>The room keeps moving. Sign in to your station.</h2>
          <ul>
            <li><strong>Floor</strong><span>Accept orders, watch tables, and close bills.</span></li>
            <li><strong>Kitchen</strong><span>Move tickets from accepted to ready.</span></li>
            <li><strong>Admin</strong><span>Look after the menu, tables, and team.</span></li>
          </ul>
          <Link to="/">Guests order from the table, without an account.</Link>
        </aside>
        <form className="customer-bill-card login-card" onSubmit={submit}>
          <Link className="brand" to="/"><div className="brand-mark">S</div><div><strong>SIP &amp; SOCIAL</strong><span>SIP | SOCIALIZE | SAVOUR</span></div></Link>
          <p className="eyebrow">Staff workspace</p>
          <h1>Welcome back.</h1>
          <label>Email<input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@sipandsocial.cafe" /></label>
          <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" /></label>
          {error && <p role="alert" className="error-message">{error}</p>}
          <button className="button primary full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
          <p>Customers can order directly from their table QR code without signing in.</p>
        </form>
      </section>
    </main>
  )
}
