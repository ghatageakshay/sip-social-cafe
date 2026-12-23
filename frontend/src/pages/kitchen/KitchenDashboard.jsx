import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, ChefHat, CircleCheck, Clock3, Flame, LogOut, RefreshCw, Utensils } from 'lucide-react'
import { extractErrorMessage } from '../../api/client'
import { kitchenApi } from '../../api/services'
import { useWebSocket } from '../../hooks/useWebSocket'
import { useToast } from '../../context/ToastContext'
import { useAuth } from '../../context/AuthContext'

const stages = [{ title: 'New tickets', status: 'ACCEPTED', action: 'start', button: 'Start cooking', icon: Flame }, { title: 'On the tawa', status: 'PREPARING', action: 'ready', button: 'Mark ready', icon: Clock3 }, { title: 'Ready to run', status: 'READY', icon: CircleCheck }]

export default function KitchenDashboard() {
  const [orders, setOrders] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(null)
  const [clock, setClock] = useState(0)
  const toast = useToast()
  const { logout, user } = useAuth()
  const navigate = useNavigate()
  const refresh = useCallback(() => kitchenApi.getOrders().then(setOrders).catch((err) => setError(extractErrorMessage(err))), [])
  useEffect(() => { refresh() }, [refresh])
  useEffect(() => { const timer = window.setInterval(() => setClock(Date.now()), 1000); return () => window.clearInterval(timer) }, [])
  useWebSocket('/ws/kitchen', { onMessage: (message) => {
    if (message.data?.id) setOrders((current) => [message.data, ...current.filter((order) => order.id !== message.data.id)])
    if (message.event === 'order.accepted') toast.notify(`${message.data.order_number} · ${message.data.table_number}`, 'New kitchen order')
  } })
  const update = async (order, action) => {
    setBusy(order.id); setError('')
    try { const updated = action === 'start' ? await kitchenApi.startOrder(order.id) : await kitchenApi.markReady(order.id); setOrders((current) => current.map((item) => item.id === updated.id ? updated : item)) }
    catch (err) { setError(extractErrorMessage(err)) } finally { setBusy(null) }
  }
  const active = orders.filter((order) => ['ACCEPTED', 'PREPARING'].includes(order.status)).length
  return <main className="kitchen-shell">
    <header className="kitchen-header"><Link className="brand" to="/"><div className="brand-mark">S</div><div><strong>SIP &amp; SOCIAL</strong><span>SIP | SOCIALIZE | SAVOUR</span></div></Link><nav className="kitchen-nav"><span className="kitchen-live"><i /> Live tickets</span><button className="kitchen-refresh" onClick={refresh} title="Refresh orders"><RefreshCw size={16} /> Refresh</button>{user?.role === 'ADMIN' && <Link to="/staff/orders"><ArrowLeft size={15} /> Floor desk</Link>}{user?.role === 'ADMIN' && <Link to="/admin/dashboard"><ChefHat size={15} /> Admin</Link>}<button className="kitchen-signout" onClick={() => { logout(); navigate('/login') }}><LogOut size={15} /> Sign out</button></nav></header>
    <section className="kitchen-board"><header className="kitchen-board-head"><div><p className="kitchen-kicker">Service in progress</p><h1>Kitchen board</h1><p>Keep the rush moving. New tickets appear here automatically.</p></div><div className="kitchen-counts"><div><Flame size={17} /><strong>{active}</strong><span>in progress</span></div><div><CircleCheck size={17} /><strong>{orders.filter((order) => order.status === 'READY').length}</strong><span>ready to run</span></div></div></header>
      {error && <p className="error-message" role="alert">{error}</p>}
      <div className="kitchen-grid">{stages.map((stage) => { const rows = orders.filter((order) => order.status === stage.status); const Icon = stage.icon; return <section className={`kitchen-lane lane-${stage.status.toLowerCase()}`} key={stage.status}><header className="kitchen-lane-head"><div><Icon size={17} /><h2>{stage.title}</h2></div><span>{String(rows.length).padStart(2, '0')}</span></header><div className="kitchen-lane-list">{rows.map((order) => { const start = order.preparing_at || order.accepted_at || order.created_at; const elapsed = Math.max(0, Math.floor((clock - new Date(start).getTime()) / 60000)); const isUrgent = elapsed >= 15 && stage.status !== 'READY'; return <article className={`kitchen-ticket ${isUrgent ? 'ticket-urgent' : ''}`} key={order.id}><header className="ticket-head"><div><strong>{order.order_number}</strong><small>{new Date(order.accepted_at || order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small></div><b>{order.table_number}</b></header><div className={`ticket-elapsed ${isUrgent ? 'urgent' : ''}`}><Clock3 size={13} /> {stage.status === 'READY' ? 'Ready for pickup' : `${elapsed} min ${isUrgent ? '· check ticket' : 'elapsed'}`}</div><div className="ticket-items">{order.items.map((item) => <div className="kitchen-ticket-item" key={item.id}><span><strong>{item.quantity}×</strong> {item.item_name}</span>{item.customization && <small>{Object.entries(item.customization).map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : value}`).join(' · ')}</small>}{item.special_instructions && <small className="ticket-note">Item note: {item.special_instructions}</small>}</div>)}</div>{order.special_instructions && <p className="instructions"><strong>Order note</strong>{order.special_instructions}</p>}{stage.action ? <button className="kitchen-action" disabled={busy === order.id} onClick={() => update(order, stage.action)}>{busy === order.id ? 'Updating…' : <>{stage.action === 'start' ? <Utensils size={15} /> : <CircleCheck size={15} />}{stage.button}</>}</button> : <div className="ready-confirm"><CircleCheck size={15} /> Waiting for floor staff</div>}</article>})}{!rows.length && <div className="kitchen-empty"><Icon size={20} /><strong>All clear</strong><span>No tickets in this stage</span></div>}</div></section>})}</div>
    </section>
  </main>
}
