import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Armchair, Check, CircleCheck, Clock3, ShoppingBag, Sparkles, Users, X } from 'lucide-react'
import { extractErrorMessage } from '../../api/client'
import { billingApi, staffApi } from '../../api/services'
import { useWebSocket } from '../../hooks/useWebSocket'

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`

export default function StaffDashboard() {
  const [tables, setTables] = useState([])
  const [orders, setOrders] = useState([])
  const [bills, setBills] = useState([])
  const [error, setError] = useState('')
  const [busyTableId, setBusyTableId] = useState(null)
  const refresh = useCallback(async () => { try { const [nextTables, nextOrders, nextBills] = await Promise.all([staffApi.getTables(), staffApi.getOrders(), billingApi.listBills()]); setTables(nextTables); setOrders(nextOrders); setBills(nextBills) } catch (err) { setError(extractErrorMessage(err)) } }, [])
  useEffect(() => { refresh() }, [refresh])
  useWebSocket('/ws/staff', { onMessage: () => { refresh() } })
  const handleTableAction = async (tableId, fn) => {
    setBusyTableId(tableId)
    setError('')
    try { await fn(tableId); await refresh() } catch (err) { setError(extractErrorMessage(err)) } finally { setBusyTableId(null) }
  }
  const pendingTables = tables.filter((table) => table.activation_status === 'PENDING')
  const active = orders.filter((order) => ['PLACED', 'ACCEPTED', 'PREPARING', 'READY'].includes(order.status))
  const stats = [
    { label: 'Total tables', value: tables.length, icon: Armchair },
    { label: 'Available', value: tables.filter((table) => table.current_status === 'Available').length, icon: CircleCheck },
    { label: 'Occupied', value: tables.filter((table) => table.current_status === 'Occupied').length, icon: Users },
    { label: 'Active orders', value: active.length, icon: ShoppingBag },
    { label: 'Ready to serve', value: orders.filter((order) => order.status === 'READY').length, icon: Clock3 },
    { label: 'Pending bills', value: bills.filter((bill) => bill.payment_status === 'UNPAID').length, icon: Clock3 },
  ]
  return <section className="page">{error && <p role="alert" className="error-message">{error}</p>}<div className="stats-grid">{stats.map(({ label, value, icon: Icon }) => <article className="stat-card" key={label}><div className="stat-icon"><Icon /></div><span>{label}</span><strong>{value}</strong></article>)}</div>
    {pendingTables.length > 0 && <div className="panel table-requests-panel"><div className="panel-heading"><div><h3><Sparkles size={16} /> Table activation requests</h3><p>Approve seated guests so their menu opens automatically.</p></div><Link to="/staff/tables">Manage tables →</Link></div><div className="table-requests-list">{pendingTables.map((table) => <div className="table-request-row" key={table.id}><div><strong>{table.table_number}</strong><span>Capacity {table.capacity} · Waiting for approval</span></div><div className="table-request-actions"><button type="button" className="button primary small" disabled={busyTableId === table.id} onClick={() => handleTableAction(table.id, staffApi.approveTable)}><Check size={14} /> Approve</button><button type="button" className="button ghost small" disabled={busyTableId === table.id} onClick={() => handleTableAction(table.id, staffApi.declineTable)}><X size={14} /> Decline</button></div></div>)}</div></div>}
    <div className="panel"><div className="panel-heading"><div><h3>Recent orders</h3><p>The latest tickets across every table. New ones appear here as guests place them.</p></div><Link to="/staff/orders">View all orders →</Link></div><div className="table-wrap"><table><thead><tr><th>Order</th><th>Table</th><th>Items</th><th>Amount</th><th>Status</th><th>Time</th></tr></thead><tbody>{orders.slice(0, 8).map((order) => <tr key={order.id}><td><strong>{order.order_number}</strong></td><td>{order.table_number}</td><td>{order.items.map((item) => `${item.quantity} × ${item.item_name}`).join(', ')}</td><td>{money(order.total_amount)}</td><td><span className={`status ${order.status.toLowerCase()}`}>{order.status}</span></td><td>{new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td></tr>)}{!orders.length && <tr><td colSpan="6" className="empty">No orders yet. Customers can scan a table QR to begin.</td></tr>}</tbody></table></div></div>
  </section>
}
