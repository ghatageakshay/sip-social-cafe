import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowDownToLine, Check, Clock3, ReceiptText, Search, WalletCards } from 'lucide-react'
import PrintableBillModal from '../../components/billing/PrintableBillModal'
import { extractErrorMessage } from '../../api/client'
import { billingApi, staffApi } from '../../api/services'
import { useWebSocket } from '../../hooks/useWebSocket'

const money = (value) => `₹${Number(value || 0).toFixed(2)}`
const tabs = ['All', 'To bill', 'Unpaid', 'Paid']

export default function Billing() {
  const [orders, setOrders] = useState([])
  const [bills, setBills] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(null)
  const [printBill, setPrintBill] = useState(null)
  const [filter, setFilter] = useState('All')
  const [query, setQuery] = useState('')
  const refresh = useCallback(async () => {
    try { const [nextOrders, nextBills] = await Promise.all([staffApi.getOrders(), billingApi.listBills()]); setOrders(nextOrders); setBills(nextBills); setError('') }
    catch (err) { setError(extractErrorMessage(err)) }
  }, [])
  useEffect(() => { refresh() }, [refresh])
  useWebSocket('/ws/staff', { onMessage: (message) => { if (message.event === 'bill.requested' || message.event.startsWith('bill.')) refresh() } })
  const run = async (id, action) => { setBusy(id); setError(''); try { await action(); await refresh() } catch (err) { setError(extractErrorMessage(err)) } finally { setBusy(null) } }
  const generate = (order) => run(order.id, async () => { const bill = await billingApi.generateBill(order.id); setPrintBill(bill) })
  const pay = (bill, method) => run(bill.id, () => billingApi.recordPayment(bill.id, method))
  const served = orders.filter((order) => ['SERVED', 'COMPLETED'].includes(order.status))
  const rows = useMemo(() => served.map((order) => ({ order, bill: bills.find((row) => row.order_id === order.id) })).filter(({ order, bill }) => {
    const matchesFilter = filter === 'All' || (filter === 'To bill' ? !bill : filter === 'Unpaid' ? bill?.payment_status === 'UNPAID' : bill?.payment_status === 'PAID')
    const term = query.trim().toLowerCase()
    return matchesFilter && (!term || `${order.table_number} ${order.order_number} ${bill?.bill_number || ''}`.toLowerCase().includes(term))
  }), [served, bills, filter, query])
  const pending = served.filter((order) => !bills.some((bill) => bill.order_id === order.id)).length
  const unpaid = bills.filter((bill) => bill.payment_status === 'UNPAID').length
  const paid = bills.filter((bill) => bill.payment_status === 'PAID').length
  const due = bills.filter((bill) => bill.payment_status === 'UNPAID').reduce((sum, bill) => sum + Number(bill.total_amount || 0), 0)

  return <section className="page billing-page">
    <header className="billing-title"><div><p className="eyebrow">Front desk · payments</p><h1>Billing, made clear.</h1><p>Turn served orders into bills, take payment, and print a receipt.</p></div><div className="billing-due"><span>Outstanding</span><strong>{money(due)}</strong><small>{unpaid} bill{unpaid === 1 ? '' : 's'} awaiting payment</small></div></header>
    {error && <p role="alert" className="error-message">{error}</p>}
    <div className="billing-summary"><div><span><ReceiptText size={16} /> Ready to bill</span><strong>{pending}</strong><small>Served orders without a bill</small></div><div><span><WalletCards size={16} /> Unpaid</span><strong>{unpaid}</strong><small>Payment still due</small></div><div><span><Check size={16} /> Paid</span><strong>{paid}</strong><small>Completed transactions</small></div></div>
    <div className="billing-toolbar"><div className="billing-tabs">{tabs.map((name) => <button className={filter === name ? 'active' : ''} key={name} onClick={() => setFilter(name)}>{name}{name === 'To bill' && pending ? <b>{pending}</b> : null}</button>)}</div><label className="billing-search"><Search size={16} /><input aria-label="Search bills" placeholder="Find table or order" value={query} onChange={(event) => setQuery(event.target.value)} /></label></div>
    <div className="billing-grid">{rows.map(({ order, bill }) => <article className={`bill-card ${bill?.payment_status === 'PAID' ? 'bill-paid' : ''}`} key={order.id}>
      <header className="bill-card-head"><div className="bill-table-mark">{order.table_number.replace(/\D/g, '').slice(-2) || 'T'}</div><div className="bill-order-meta"><strong>{order.table_number}</strong><span>{order.order_number} · {order.items.length} item{order.items.length === 1 ? '' : 's'}</span></div><span className={`bill-state ${bill ? bill.payment_status.toLowerCase() : 'tobill'}`}>{bill ? bill.payment_status : order.bill_requested ? 'Bill requested' : 'Ready to bill'}</span></header>
      <div className="bill-card-items">{order.items.slice(0, 3).map((item) => <div key={item.id}><span><b>{item.quantity}×</b> {item.item_name}</span><strong>{money(item.total_price)}</strong></div>)}{order.items.length > 3 && <details className="bill-more"><summary>Show {order.items.length - 3} more items</summary>{order.items.slice(3).map((item) => <div key={item.id}><span><b>{item.quantity}×</b> {item.item_name}</span><strong>{money(item.total_price)}</strong></div>)}</details>}</div>
      <div className="bill-card-total"><span>{bill ? 'Amount due' : 'Order total'}</span><strong>{money(bill?.total_amount ?? order.total_amount)}</strong></div>
      {!bill ? <button className="button primary full" disabled={busy === order.id} onClick={() => generate(order)}>{busy === order.id ? 'Preparing bill…' : <><ReceiptText size={15} /> Generate bill</>}</button> : bill.payment_status === 'UNPAID' ? <><div className="bill-pay-actions"><button className="button primary" disabled={busy === bill.id} onClick={() => pay(bill, 'COUNTER')}>Counter</button><button className="button ghost" disabled={busy === bill.id} onClick={() => pay(bill, 'CASH')}>Cash</button><button className="button ghost" disabled={busy === bill.id} onClick={() => pay(bill, 'ONLINE')}>Online</button><button className="bill-print" aria-label="Print bill" onClick={() => setPrintBill(bill)}><ArrowDownToLine size={16} /></button></div><small className="bill-tax-note">Includes tax · {money(bill.tax_amount)}</small></> : <div className="bill-paid-footer"><span><Check size={15} /> Paid via {bill.payment_method || 'payment'}</span><button className="button ghost small" onClick={() => setPrintBill(bill)}>Print receipt</button></div>}
    </article>)}
    {!rows.length && <div className="panel empty billing-empty"><Clock3 size={24} /><strong>{query ? 'No matching bills' : filter === 'To bill' ? 'Everything is billed' : 'Nothing here yet'}</strong><span>{query ? 'Try a table number or order ID.' : 'Served orders and their payment states will show up here.'}</span></div>}</div>
    {printBill && <PrintableBillModal bill={printBill} onClose={() => setPrintBill(null)} />}
  </section>
}
