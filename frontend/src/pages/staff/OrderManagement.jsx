import { useCallback, useEffect, useState } from 'react'
import { extractErrorMessage } from '../../api/client'
import { staffApi } from '../../api/services'
import { useWebSocket } from '../../hooks/useWebSocket'
import { useToast } from '../../context/ToastContext'

const states = ['All', 'PLACED', 'ACCEPTED', 'PREPARING', 'READY', 'SERVED', 'COMPLETED', 'REJECTED', 'CANCELLED']
const money = (value) => `₹${Number(value || 0).toFixed(2)}`

export default function OrderManagement() {
  const [orders, setOrders] = useState([])
  const [filter, setFilter] = useState('All')
  const [rejecting, setRejecting] = useState(null)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const refresh = useCallback(() => staffApi.getOrders().then(setOrders).catch((err) => setError(extractErrorMessage(err))), [])
  useEffect(() => { refresh() }, [refresh])
  useWebSocket('/ws/staff', { onMessage: (message) => {
    if (message.event.startsWith('order.') && message.data?.id) setOrders((current) => [message.data, ...current.filter((order) => order.id !== message.data.id)])
    if (message.event === 'bill.requested' && message.data?.id) setOrders((current) => [message.data, ...current.filter((order) => order.id !== message.data.id)])
    if (message.event === 'order.placed') toast.notify(`${message.data.order_number} arrived for ${message.data.table_number}.`, 'New order')
    if (message.event === 'order.ready') toast.notify(`${message.data.order_number} is ready at ${message.data.table_number}.`, 'Ready to serve')
    if (message.event === 'bill.requested') toast.notify(`${message.data.order_number} at ${message.data.table_number} needs a bill.`, 'Bill requested')
  } })

  const act = async (order, action) => {
    setBusy(true); setError('')
    try {
      const updated = action === 'accept' ? await staffApi.acceptOrder(order.id) : action === 'serve' ? await staffApi.serveOrder(order.id) : await staffApi.rejectOrder(order.id, reason.trim())
      setOrders((current) => current.map((item) => item.id === updated.id ? updated : item))
      setRejecting(null); setReason('')
    } catch (err) { setError(extractErrorMessage(err)) } finally { setBusy(false) }
  }
  const visible = filter === 'All' ? orders : orders.filter((order) => order.status === filter)

  return <section className="page"><div className="filters">{states.map((state) => <button className={filter === state ? 'active' : ''} key={state} onClick={() => setFilter(state)}>{state}</button>)}</div>{error && <p role="alert" className="error-message">{error}</p>}
    <div className="order-list">{visible.map((order) => <article className="order-row" key={order.id}>
      <div><strong>{order.order_number}</strong><span>{order.table_number} · {new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></div>
      <div className="order-items">{order.items.map((item) => <span key={item.id}>{item.quantity} × {item.item_name}</span>)}{order.special_instructions && <span>Note: {order.special_instructions}</span>}</div>
      <strong>{money(order.total_amount)}</strong><span className={`status ${order.status.toLowerCase()}`}>{order.status}</span>
      <div className="row-actions">{order.status === 'PLACED' && <><button className="button primary small" disabled={busy} onClick={() => act(order, 'accept')}>Accept</button><button className="button danger small" onClick={() => { setRejecting(order); setReason('') }}>Reject</button></>}{order.status === 'READY' && <button className="button primary small" disabled={busy} onClick={() => act(order, 'serve')}>Mark served</button>}{order.bill_requested && <span className="status pending">Bill requested</span>}</div>
    </article>)}{!visible.length && <div className="panel empty">No orders match this filter.</div>}</div>
    {rejecting && <div className="modal-backdrop"><form className="modal" onSubmit={(event) => { event.preventDefault(); act(rejecting, 'reject') }}><h3>Reject {rejecting.order_number}</h3><textarea required minLength="2" maxLength="300" value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Reason for rejection" /><div className="modal-actions"><button type="button" className="button ghost" onClick={() => setRejecting(null)}>Cancel</button><button className="button danger" disabled={busy}>Reject order</button></div></form></div>}
  </section>
}
