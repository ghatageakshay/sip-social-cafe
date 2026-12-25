import { useCallback, useEffect, useState } from 'react'
import { extractErrorMessage } from '../../api/client'
import { staffApi } from '../../api/services'
import { useWebSocket } from '../../hooks/useWebSocket'
import { useToast } from '../../context/ToastContext'

const states = ['All', 'PLACED', 'ACCEPTED', 'PREPARING', 'READY', 'SERVED', 'COMPLETED', 'REJECTED', 'CANCELLED']
const money = (value) => `₹${Number(value || 0).toFixed(2)}`

export default function OrderManagement() {
  const [orders, setOrders] = useState([])
  const [staff, setStaff] = useState([])
  const [filter, setFilter] = useState('All')
  const [rejecting, setRejecting] = useState(null)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const refresh = useCallback(() => staffApi.getOrders().then(setOrders).catch((err) => setError(extractErrorMessage(err))), [])
  const refreshStaff = useCallback(() => staffApi.getAssignableStaff().then(setStaff).catch((err) => setError(extractErrorMessage(err))), [])
  useEffect(() => { refresh(); refreshStaff() }, [refresh, refreshStaff])
  useWebSocket('/ws/staff', { onMessage: (message) => {
    if (message.event.startsWith('order.') && message.data?.id) setOrders((current) => [message.data, ...current.filter((order) => order.id !== message.data.id)])
    if (message.event === 'bill.requested' && message.data?.id) setOrders((current) => [message.data, ...current.filter((order) => order.id !== message.data.id)])
    if (message.event.startsWith('order.') || message.event === 'bill.requested') refreshStaff()
    if (message.event === 'order.placed') toast.notify(`${message.data.order_number} arrived for ${message.data.table_number}.`, 'New order')
    if (message.event === 'order.ready') toast.notify(`${message.data.order_number} is ready at ${message.data.table_number}.`, 'Ready to serve')
    if (message.event === 'bill.requested') toast.notify(`${message.data.order_number} at ${message.data.table_number} needs a bill.`, 'Bill requested')
  } })

  const act = async (order, action) => {
    setBusy(true); setError('')
    try {
      const updated = action === 'accept'
        ? await staffApi.acceptOrder(order.id)
        : action === 'serve'
          ? await staffApi.serveOrder(order.id)
          : null
      if (updated) {
        setOrders((current) => current.map((item) => item.id === updated.id ? updated : item))
        refreshStaff()
      }
    } catch (err) { setError(extractErrorMessage(err)) } finally { setBusy(false) }
  }
  const rejectOrder = async (event) => {
    event.preventDefault()
    if (!rejecting || reason.trim().length < 2) {
      setError('Please enter a rejection reason of at least 2 characters.')
      return
    }
    setBusy(true); setError('')
    try {
      const updated = await staffApi.rejectOrder(rejecting.id, reason.trim())
      setOrders((current) => current.map((item) => item.id === updated.id ? updated : item))
      refreshStaff()
      setRejecting(null)
      setReason('')
    } catch (err) { setError(extractErrorMessage(err)) } finally { setBusy(false) }
  }
  const visible = filter === 'All' ? orders : orders.filter((order) => order.status === filter)
  const activeCount = orders.filter((order) => ['PLACED', 'ACCEPTED', 'PREPARING', 'READY'].includes(order.status)).length
  const unassignedCount = orders.filter((order) => !order.assigned_staff_id && !['COMPLETED', 'REJECTED', 'CANCELLED'].includes(order.status)).length
  const assign = async (order, staffId, autoAssign = false) => {
    setBusy(true); setError('')
    try {
      const updated = await staffApi.assignOrder(order.id, autoAssign ? null : (staffId ? Number(staffId) : null), autoAssign)
      setOrders((current) => current.map((item) => item.id === updated.id ? updated : item))
      refreshStaff()
    } catch (err) { setError(extractErrorMessage(err)) } finally { setBusy(false) }
  }
  const availableStaff = staff.filter((member) => member.is_available)
  const earliestEta = staff.length ? staff.reduce((earliest, member) => {
    const eta = new Date(member.expected_available_at).getTime()
    return !earliest || eta < earliest.eta ? { eta, name: member.full_name } : earliest
  }, null) : null
  const formatEta = (value) => value ? new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''

  return <section className="page order-management-page">
    <header className="orders-hero"><div className="orders-hero-copy"><span className="eyebrow">FLOOR OPERATIONS</span><h1>Order <em>management</em></h1><p>Keep every table moving and make sure each order has an owner.</p></div><div className="orders-glance"><div><span>Active orders</span><strong>{activeCount}</strong></div><div className={unassignedCount ? 'needs-attention' : ''}><span>Need assignment</span><strong>{unassignedCount}</strong></div></div></header>
    <div className="orders-toolbar"><div><span className="toolbar-title">Live order queue</span><span className="toolbar-count">{visible.length} {visible.length === 1 ? 'order' : 'orders'}</span></div><div className="filters">{states.map((state) => <button className={filter === state ? 'active' : ''} key={state} onClick={() => setFilter(state)}>{state}</button>)}</div></div>
    {error && <p role="alert" className="error-message">{error}</p>}
    <div className="order-list">{visible.map((order) => <article className={`order-row ${!order.assigned_staff_id && !['COMPLETED', 'REJECTED', 'CANCELLED'].includes(order.status) ? 'needs-assignment' : ''}`} key={order.id}>
      <div className="order-identity"><span className="order-table-tag">{order.table_number}</span><div><strong>{order.order_number}</strong><span>{new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></div></div>
      <div className="order-items">{order.items.map((item) => <span key={item.id}>{item.quantity} × {item.item_name}</span>)}{order.special_instructions && <span className="order-note">Note: {order.special_instructions}</span>}</div>
      <strong className="order-total">{money(order.total_amount)}</strong><span className={`status ${order.status.toLowerCase()}`}>{order.status}</span>
      <label className="order-assignment"><span>Assigned to</span><select aria-label={`Assign staff to ${order.order_number}`} disabled={busy} value={order.assigned_staff_id || ''} onChange={(event) => event.target.value === 'auto' ? assign(order, null, true) : assign(order, event.target.value)}>
        <option value="">Unassigned</option>
        {staff.map((member) => <option key={member.id} value={member.id} disabled={!member.is_available && member.id !== order.assigned_staff_id}>{member.full_name}{member.is_available ? ' — Available' : ` — Busy${member.expected_available_at ? ` (free ~${formatEta(member.expected_available_at)})` : ''}`}</option>)}
        {!availableStaff.length && staff.length > 0 && <option value="auto">Queue — earliest staff{earliestEta ? ` (~${formatEta(earliestEta.eta)})` : ''}</option>}
      </select></label>
      <div className="row-actions">{order.status === 'PLACED' && <><button className="button primary small" disabled={busy} onClick={() => act(order, 'accept')}>Accept</button><button className="button danger small" onClick={() => { setRejecting(order); setReason('') }}>Reject</button></>}{order.status === 'READY' && <button className="button primary small" disabled={busy} onClick={() => act(order, 'serve')}>Mark served</button>}{order.bill_requested && <span className="status pending">Bill requested</span>}</div>
    </article>)}{!visible.length && <div className="panel empty">No orders match this filter.</div>}</div>
    {rejecting && <div className="modal-backdrop"><form className="modal" onSubmit={rejectOrder}><h3>Reject {rejecting.order_number}</h3><textarea required minLength="2" maxLength="300" value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Reason for rejection" /><div className="modal-actions"><button type="button" className="button ghost" onClick={() => setRejecting(null)}>Cancel</button><button type="submit" className="button danger" disabled={busy}>Reject order</button></div></form></div>}
  </section>
}
