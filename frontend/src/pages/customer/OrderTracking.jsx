import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams, useParams } from 'react-router-dom'
import { customerApi } from '../../api/services'
import { extractErrorMessage } from '../../api/client'
import { useWebSocket } from '../../hooks/useWebSocket'
import BrandLoader from '../../components/common/BrandLoader'

const stages = ['PLACED', 'ACCEPTED', 'PREPARING', 'READY', 'SERVED', 'COMPLETED']
const statusLine = {
  PLACED: 'The floor has your order.',
  ACCEPTED: 'Accepted. The kitchen is next.',
  PREPARING: 'The kitchen is cooking this now.',
  READY: 'Ready. A server will bring it over.',
  SERVED: 'Served. Enjoy, then request the bill when you are ready.',
  COMPLETED: 'Settled. Thank you for sitting with us.',
  REJECTED: 'The floor could not take this order.',
  CANCELLED: 'This order was cancelled before it was served.',
}
const money = (value) => `₹${Number(value || 0).toFixed(2)}`

export default function OrderTracking() {
  const { orderId } = useParams()
  const [params] = useSearchParams()
  const qrId = params.get('table') || ''
  const [order, setOrder] = useState(null)
  const [error, setError] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const refresh = useCallback(() => customerApi.getOrder(orderId, qrId).then(setOrder).catch((err) => setError(extractErrorMessage(err))), [orderId, qrId])
  useEffect(() => { refresh() }, [refresh])
  useWebSocket(qrId ? `/ws/table/${encodeURIComponent(qrId)}` : '', { enabled: Boolean(qrId), onMessage: (message) => { if (message.event === 'order.updated' && String(message.data?.id) === orderId) setOrder(message.data) } })

  if (error && !order) return <main className="customer invalid">{error}<p><Link to="/">Return home</Link></p></main>
  if (!order) return <BrandLoader message="Loading your order…" />
  const index = stages.indexOf(order.status)
  const failed = ['REJECTED', 'CANCELLED'].includes(order.status)
  const canCancel = ['PLACED', 'ACCEPTED'].includes(order.status)
  const cancelOrder = async () => {
    if (!window.confirm('Cancel this order?')) return
    setCancelling(true); setError('')
    try { setOrder(await customerApi.cancelOrder(order.id, qrId)) }
    catch (err) { setError(extractErrorMessage(err)) }
    finally { setCancelling(false) }
  }
  return <main className="tracking customer"><header className="customer-flow-header"><Link className="brand" to="/"><div className="brand-mark">S</div><div><strong>SIP &amp; SOCIAL</strong><span>SIP | SOCIALIZE | SAVOUR</span></div></Link></header><div className="tracking-card">
    <p className="eyebrow">{failed ? 'Order update' : 'Live order status'}</p><h1>{failed ? (order.status === 'REJECTED' ? 'Not accepted' : 'Cancelled') : order.status === 'COMPLETED' ? 'All settled' : `Your order is ${order.status.toLowerCase()}`}</h1>
    <p>{statusLine[order.status] || `${order.order_number} · ${order.table_number}`}</p>
    <p className="tracking-meta">{order.order_number} · {order.table_number}</p>
    {failed ? <div className="exception">{order.rejection_reason || 'This order was not completed.'}</div> : <div className="progress">{stages.slice(0, 5).map((stage, stageIndex) => <div className={stageIndex <= Math.min(index, 4) ? 'done' : ''} key={stage}><i>{stageIndex + 1}</i><span>{stage === 'PLACED' ? 'Order placed' : stage[0] + stage.slice(1).toLowerCase()}</span></div>)}</div>}
    <div className="tracking-items">{order.items.map((item) => <div key={item.id}><span>{item.quantity} × {item.item_name}</span><strong>{money(item.total_price)}</strong></div>)}</div>
    {order.special_instructions && <p className="instructions">“{order.special_instructions}”</p>}<div className="tracking-total"><span>Total</span><strong>{money(order.total_amount)}</strong></div>
    {!failed && order.status !== 'COMPLETED' && <button className="button danger tracking-cancel" disabled={cancelling || !canCancel} onClick={cancelOrder}>{cancelling ? 'Cancelling…' : canCancel ? 'Cancel order' : 'Cancellation unavailable'}</button>}
    {error && <p role="alert" className="error-message">{error}</p>}
    <div className="tracking-links">{qrId && <Link to={`/menu/${qrId}`}>Order more</Link>}{qrId && <Link to={`/bill/${qrId}`}>Request / view bill</Link>}</div>
  </div></main>
}
