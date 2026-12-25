import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { customerApi } from '../../api/services'
import { extractErrorMessage } from '../../api/client'
import { useWebSocket } from '../../hooks/useWebSocket'
import BrandLoader from '../../components/common/BrandLoader'

const money = (value) => `₹${Number(value || 0).toFixed(2)}`

export default function CustomerBill() {
  const { tableId: qrId } = useParams()
  const [table, setTable] = useState(null)
  const [orders, setOrders] = useState([])
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [printRequest, setPrintRequest] = useState(null)
  const printingOrderId = printRequest?.orderId ?? null
  const refresh = useCallback(() => Promise.all([customerApi.getTable(qrId), customerApi.getTableOrders(qrId)]).then(([nextTable, nextOrders]) => { setTable(nextTable); setOrders(nextOrders) }).catch((err) => setError(extractErrorMessage(err))), [qrId])
  useEffect(() => { refresh() }, [refresh])
  useEffect(() => {
    const clearPrint = () => setPrintRequest(null)
    window.addEventListener('afterprint', clearPrint)
    return () => window.removeEventListener('afterprint', clearPrint)
  }, [])
  useEffect(() => {
    if (!printRequest) return
    const frame = requestAnimationFrame(() => window.print())
    return () => cancelAnimationFrame(frame)
  }, [printRequest])
  useWebSocket(`/ws/table/${encodeURIComponent(qrId)}`, { onMessage: (message) => { if (message.event === 'order.updated' || message.event.startsWith('bill.')) refresh() } })

  const requestBill = async (orderId) => {
    setBusyId(orderId)
    setError('')
    try { await customerApi.requestBill(orderId, qrId); await refresh() } catch (err) { setError(extractErrorMessage(err)) } finally { setBusyId(null) }
  }

  if (error && !table) return <main className="customer invalid">{error}<p><Link to="/">Return home</Link></p></main>
  if (!table) return <BrandLoader message="Loading your table bill…" />
  const relevant = orders.filter((order) => !['REJECTED', 'CANCELLED'].includes(order.status))
  return <main className="customer bill-page"><header className="customer-flow-header no-print"><Link className="brand" to="/"><div className="brand-mark">S</div><div><strong>SIP &amp; SOCIAL</strong><span>SIP | SOCIALIZE | SAVOUR</span></div></Link></header><div className={`customer-bill-card${printingOrderId ? ' printing-single' : ''}`}>
    <Link className="no-print" to={`/menu/${qrId}`}>← Back to menu</Link><p className="eyebrow no-print">{table.table_number} · Bill</p><h1 className="no-print">Settle the table</h1><p className="bill-lead no-print">Request a bill once an order has been served. Tax and the final total appear after staff generate it.</p>
    {error && <p className="error-message no-print" role="alert">{error}</p>}
    {!relevant.length && <p className="no-print">No orders have been placed at this table yet.</p>}
    {relevant.map((order) => <section className={`bill-card${printingOrderId === order.id ? ' is-printing' : ''}`} key={order.id}>
      <div className="panel-heading"><div><h3>{order.order_number}</h3><p>{order.status}</p></div>{order.bill && <span className={`payment-state ${order.bill.payment_status === 'PAID' ? 'paid' : ''}`}>{order.bill.payment_status}</span>}</div>
      <div className="bill-items">{order.items.map((item) => <div key={item.id}><span>{item.quantity} × {item.item_name}</span><strong>{money(item.total_price)}</strong></div>)}</div>
      {order.bill ? <div className="bill-totals"><div><span>Subtotal</span><strong>{money(order.bill.subtotal)}</strong></div><div><span>Tax</span><strong>{money(order.bill.tax_amount)}</strong></div><div><span>Discount</span><strong>−{money(order.bill.discount_amount)}</strong></div><div className="grand"><span>Total</span><strong>{money(order.bill.total_amount)}</strong></div><button type="button" className="button ghost no-print" onClick={() => setPrintRequest({ orderId: order.id, nonce: Date.now() })}>Print bill</button></div> : <div className="bill-totals"><div><span>Order total</span><strong>{money(order.total_amount)}</strong></div>{order.bill_requested ? <p>Your bill request has been sent to staff.</p> : ['SERVED', 'COMPLETED'].includes(order.status) ? <button className="button primary" disabled={busyId === order.id} onClick={() => requestBill(order.id)}>{busyId === order.id ? 'Requesting…' : 'Request bill'}</button> : <p>Bill request is available after the order is served.</p>}</div>}
    </section>)}
  </div></main>
}
