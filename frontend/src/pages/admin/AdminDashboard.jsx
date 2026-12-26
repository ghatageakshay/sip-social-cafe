import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChefHat, ClipboardList, Clock3, Download, FileSpreadsheet, LogOut, Pencil, Plus, X, CircleDollarSign, ShoppingBag, ReceiptText, TrendingUp, WalletCards } from 'lucide-react'
import { adminApi, staffApi } from '../../api/services'
import { extractErrorMessage, resolveImageUrl } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { useWebSocket } from '../../hooks/useWebSocket'
import { applyFoodImageFallback } from '../../utils/foodImageFallback'
import { downloadSalesExcel } from '../../utils/salesReportExport'
import { DEFAULT_BILL_SETTINGS, ReceiptBody } from '../../components/billing/PrintableBillModal'

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
const blankItem = { category_id: '', name: '', description: '', price: '', is_available: true, is_veg: true, prep_time_minutes: 10 }

export default function AdminDashboard() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const productFormRef = useRef(null)
  const [tab, setTab] = useState('Overview')
  const [dashboard, setDashboard] = useState(null)
  const [analytics, setAnalytics] = useState(null)
  const [analyticsDays, setAnalyticsDays] = useState(30)
  const [categories, setCategories] = useState([])
  const [items, setItems] = useState([])
  const [tables, setTables] = useState([])
  const [staff, setStaff] = useState([])
  const [orders, setOrders] = useState([])
  const [bills, setBills] = useState([])
  const [form, setForm] = useState(blankItem)
  const [tableName, setTableName] = useState('')
  const [categoryName, setCategoryName] = useState('')
  const [orderFilter, setOrderFilter] = useState('All')
  const [orderDate, setOrderDate] = useState('')
  const [member, setMember] = useState({ full_name: '', email: '', password: '', role: 'STAFF' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [showUnavailable, setShowUnavailable] = useState(false)
  const [billSettings, setBillSettings] = useState(DEFAULT_BILL_SETTINGS)
  const [settingsSaved, setSettingsSaved] = useState('')
  const load = useCallback(async () => {
    try {
      const [summary, cats, menu, tableRows, staffRows, orderRows, billRows, analyticsRows, settingsRow] = await Promise.all([
        adminApi.getDashboard(), adminApi.listCategories(), adminApi.listMenu(), adminApi.listTables(), adminApi.listStaff(), adminApi.listOrders(), adminApi.listBills(), adminApi.getAnalytics(analyticsDays), adminApi.getBillSettings(),
      ])
      setDashboard(summary); setCategories(cats); setItems(menu); setTables(tableRows); setStaff(staffRows); setOrders(orderRows); setBills(billRows); setAnalytics(analyticsRows); if (settingsRow) setBillSettings(settingsRow)
    } catch (err) { setError(extractErrorMessage(err)) }
  }, [analyticsDays])
  useEffect(() => { load() }, [load])
  useWebSocket('/ws/staff', { onMessage: (message) => { if (message.event?.startsWith('table.')) load() } })
  const run = async (action) => { setBusy(true); setError(''); try { await action(); await load() } catch (err) { setError(extractErrorMessage(err)) } finally { setBusy(false) } }
  const saveItem = (event) => { event.preventDefault(); const payload = { ...form, category_id: Number(form.category_id), price: Number(form.price), prep_time_minutes: Number(form.prep_time_minutes) }; run(async () => { if (form.id) await adminApi.updateMenuItem(form.id, payload); else await adminApi.createMenuItem(payload); setForm(blankItem) }) }
  const uploadImage = (file) => file && run(async () => { const result = await adminApi.uploadMenuImage(file); setForm((current) => ({ ...current, image_url: result.image_url })) })
  const editItem = (item) => { setForm({ ...item, category_id: String(item.category_id), price: String(item.price), prep_time_minutes: item.prep_time_minutes }); setTab('Menu'); window.setTimeout(() => productFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40) }
  const resetItemForm = () => setForm({ ...blankItem })
  const createTable = (event) => { event.preventDefault(); run(async () => { await adminApi.createTable({ table_number: tableName, capacity: 4 }); setTableName('') }) }
  const createCategory = (event) => { event.preventDefault(); run(async () => { await adminApi.createCategory({ name: categoryName, description: '', sort_order: categories.length + 1 }); setCategoryName('') }) }
  const createStaff = (event) => { event.preventDefault(); run(async () => { await adminApi.createStaff(member); setMember({ full_name: '', email: '', password: '', role: 'STAFF' }) }) }
  const toggleTable = (table) => run(() => adminApi.updateTable(table.id, { is_active: !table.is_active }))
  const toggleStaff = (user) => run(() => adminApi.updateStaff(user.id, { is_active: !user.is_active }))
  const editStaff = (user) => {
    const full_name = window.prompt('Full name', user.full_name)
    if (full_name === null || !full_name.trim()) return
    const role = window.prompt('Role: STAFF, KITCHEN or ADMIN', user.role)?.trim().toUpperCase()
    if (!role) return
    if (!['STAFF', 'KITCHEN', 'ADMIN'].includes(role)) { setError('Choose STAFF, KITCHEN or ADMIN.'); return }
    run(() => adminApi.updateStaff(user.id, { full_name: full_name.trim(), role }))
  }
  const editTable = (table) => {
    const tableNumber = window.prompt('Table name', table.table_number)
    if (tableNumber === null || !tableNumber.trim()) return
    const capacity = Number(window.prompt('Seats / capacity', String(table.capacity)))
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 20) { setError('Capacity must be from 1 to 20.'); return }
    run(() => adminApi.updateTable(table.id, { table_number: tableNumber.trim(), capacity }))
  }
  const qrDownload = async (table) => { setError(''); try { const qr = await adminApi.generateQr(table.id); const link = document.createElement('a'); link.href = qr.qr_image_base64.startsWith('data:') ? qr.qr_image_base64 : `data:image/png;base64,${qr.qr_image_base64}`; link.download = `${table.table_number.replaceAll(' ', '-')}-qr.png`; link.click() } catch (err) { setError(extractErrorMessage(err)) } }
  const tabs = ['Overview', 'Sales analytics', 'Menu', 'Tables', 'Team', 'Accounts', 'Orders', 'Bills', 'Settings']
  const saveBillSettings = (event) => {
    event.preventDefault()
    setSettingsSaved('')
    run(async () => {
      const updated = await adminApi.updateBillSettings(billSettings)
      setBillSettings(updated)
      setSettingsSaved('Receipt format saved.')
    })
  }
  const previewBill = {
    bill_number: 'BILL-20261226-001',
    order_number: 'SN-20261208-001',
    table_number: 'Table 02',
    generated_at: new Date().toISOString(),
    paid_at: new Date().toISOString(),
    subtotal: 200,
    discount_amount: 0,
    tax_amount: 10,
    total_amount: 210,
    payment_status: 'PAID',
    payment_method: 'UPI',
    items: [
      { id: 1, item_name: 'Masala tea', quantity: 2, unit_price: 40, total_price: 80 },
      { id: 2, item_name: 'Grilled sandwich', quantity: 1, unit_price: 120, total_price: 120 },
    ],
  }
  const menuItems = showUnavailable ? items : items.filter((item) => item.is_available)
  const unavailableCount = items.length - items.filter((item) => item.is_available).length
  const salesDays = analytics?.daily || []
  const salesMax = Math.max(1, ...salesDays.map((day) => day.sales))
  const ordersMax = Math.max(1, ...salesDays.map((day) => day.orders))
  const chartPoints = salesDays.map((day, index) => `${salesDays.length < 2 ? 50 : index / (salesDays.length - 1) * 100},${92 - day.sales / salesMax * 78}`).join(' ')
  const chartArea = `0,100 ${chartPoints} 100,100`
  const topItemMax = Math.max(1, ...(analytics?.top_items || []).map((item) => item.quantity))
  const categoryList = analytics?.sales_by_category || []
  const categoryMax = Math.max(1, ...categoryList.map((item) => item.revenue))
  const paymentMethods = analytics?.payments_by_method || []
  const paymentTotal = Math.max(0.01, paymentMethods.reduce((sum, item) => sum + Number(item.amount || 0), 0))
  const methodColors = ['#e3c56e', '#58b389', '#d87c4a', '#7c9ce0']
  const pendingTableCount = tables.filter((t) => t.activation_status === 'PENDING').length
  const pendingOrderCount = orders.filter((o) => o.status === 'PLACED').length
  const unpaidBillCount = bills.filter((b) => b.payment_status === 'UNPAID').length
  const tabBadge = (name) => name === 'Tables' ? pendingTableCount : name === 'Orders' ? pendingOrderCount : name === 'Bills' ? unpaidBillCount : 0
  const avgBill = analytics?.paid_bills ? analytics.total_sales / analytics.paid_bills : 0

  return <main className="page admin-page"><header className="admin-heading no-print"><div><p className="eyebrow">SIP &amp; SOCIAL · ADMINISTRATION</p><h1>Operations control</h1></div><div className="admin-heading-actions"><span className="admin-welcome">{user?.full_name}</span><Link className="button ghost" to="/staff/dashboard"><ClipboardList size={15} /> Staff</Link><Link className="button ghost" to="/kitchen/dashboard"><ChefHat size={15} /> Kitchen</Link><button className="button ghost" onClick={() => { logout(); navigate('/login') }}><LogOut size={15} /> Sign out</button></div></header>
    <nav className="filters no-print">{tabs.map((name) => { const badge = tabBadge(name); return <button className={tab === name ? 'active' : ''} key={name} onClick={() => setTab(name)}>{name}{badge > 0 && <b className="tab-badge">{badge}</b>}</button> })}</nav>{error && <p role="alert" className="error-message no-print">{error}</p>}{busy && <p className="muted no-print">Saving changes…</p>}
    {tab === 'Overview' && <>
      <section className="operations-overview">
        <header className="operations-overview-head">
          <div><span className="eyebrow">TODAY'S OPERATIONS</span><h2>Cafe overview</h2><p>A quick view of orders, revenue and active resources.</p></div>
          <button className="button ghost" type="button" onClick={load}>Refresh overview</button>
        </header>
        <div className="operations-kpis">
          {[['Total orders', dashboard?.total_orders], ['Active orders', dashboard?.active_orders], ['Completed', dashboard?.completed_orders], ['Paid revenue', money(dashboard?.total_revenue)], ['Pending bills', dashboard?.pending_bills], ['Active tables', dashboard?.total_tables], ['Active menu items', dashboard?.active_menu_items], ['Active team', dashboard?.active_staff]].map(([label, value]) => <article className="operations-kpi" key={label}><span>{label}</span><strong>{value ?? '—'}</strong></article>)}
        </div>
      </section>
      <div className="operations-detail-grid">
        <div className="panel operations-panel">
          <div className="panel-heading"><h3>Popular menu items</h3></div>
          <div className="table-wrap operations-table"><table><thead><tr><th>Item</th><th>Qty sold</th><th>Revenue</th></tr></thead><tbody>{(dashboard?.popular_items || []).map((item, index) => <tr key={`${item.item_name}-${index}`}><td>{item.item_name}</td><td>{item.quantity_sold}</td><td>{money(item.revenue)}</td></tr>)}</tbody></table>{!(dashboard?.popular_items || []).length && <p className="analytics-empty">No item sales recorded yet.</p>}</div>
        </div>
        <div className="panel operations-panel operations-status">
          <div className="panel-heading"><h3>Order status</h3></div>
          {Object.keys(dashboard?.status_breakdown || {}).length
            ? Object.entries(dashboard.status_breakdown).map(([status, count]) => <div className="operations-status-row" key={status}><span>{status}</span><strong>{count}</strong></div>)
            : <p className="analytics-empty">No orders recorded yet.</p>}
        </div>
      </div>
    </>}
    {tab === 'Sales analytics' && <section className="analytics-dashboard printable-sales-report">
      <header className="analytics-heading">
        <div>
          <span className="eyebrow">BUSINESS PERFORMANCE · SIP &amp; SOCIAL</span>
          <h2>Sales dashboard</h2>
          <p>Track paid bills, revenue by category, payment methods, and daily order trends (last {analyticsDays} days).</p>
        </div>
        <div className="analytics-toolbar no-print">
          <label>Reporting period
            <select value={analyticsDays} onChange={(event) => setAnalyticsDays(Number(event.target.value))}>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
            </select>
          </label>
          <button type="button" className="button ghost small" disabled={!analytics} onClick={() => downloadSalesExcel(analytics, analyticsDays)}>
            <FileSpreadsheet size={15} /> Download Excel
          </button>
          <button type="button" className="button primary small" disabled={!analytics} onClick={() => window.print()}>
            <Download size={15} /> Download PDF
          </button>
        </div>
      </header>

      <div className="sales-stats-bar">
        <article><span><CircleDollarSign size={14} /> Collected sales</span><strong>{money(analytics?.total_sales)}</strong><small>Tax {money(analytics?.total_tax)} · Disc {money(analytics?.total_discount)}</small></article>
        <article><span><ReceiptText size={14} /> Total bills paid</span><strong>{analytics?.paid_bills ?? '—'}</strong><small>{analytics?.today_paid_bills ?? 0} paid today</small></article>
        <article><span><TrendingUp size={14} /> Average bill</span><strong>{money(avgBill)}</strong><small>Per settled bill</small></article>
        <article><span><WalletCards size={14} /> Today&apos;s sales</span><strong>{money(analytics?.today_sales)}</strong><small>Collected today</small></article>
        <article><span><Clock3 size={14} /> Unpaid bills</span><strong>{analytics?.unpaid_bills ?? 0}</strong><small>{money(analytics?.unpaid_amount)} pending</small></article>
        <article><span><ShoppingBag size={14} /> Total orders</span><strong>{analytics?.orders ?? '—'}</strong><small>Excludes cancelled &amp; rejected</small></article>
      </div>

      <div className="analytics-grid">
        <section className="panel analytics-sales-panel">
          <div className="analytics-panel-head"><div><h3>Revenue trend</h3><p>Daily collected revenue from paid bills</p></div><strong>{money(analytics?.total_sales)}</strong></div>
          <div className="sales-chart-wrap">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={`Daily paid sales over the last ${analyticsDays} days`}>
              <defs><linearGradient id="salesFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#d9b65d" stopOpacity=".36"/><stop offset="100%" stopColor="#d9b65d" stopOpacity="0"/></linearGradient></defs>
              <polygon points={chartArea} fill="url(#salesFill)"/>
              <polyline points={chartPoints} fill="none" stroke="#e3c56e" strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round"/>
              {salesDays.map((day, index) => <circle key={day.date} cx={salesDays.length < 2 ? 50 : index / (salesDays.length - 1) * 100} cy={92 - day.sales / salesMax * 78} r="1.5" fill="#f2d989"><title>{day.date}: {money(day.sales)}</title></circle>)}
            </svg>
          </div>
          <div className="sales-axis">{salesDays.filter((_, index) => index === 0 || index === salesDays.length - 1 || index === Math.floor(salesDays.length / 2)).map((day) => <span key={day.date}>{new Date(`${day.date}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>)}</div>
        </section>

        <section className="panel analytics-orders-bar-panel">
          <div className="analytics-panel-head"><div><h3>Daily orders</h3><p>Order volume across the period</p></div><strong>{analytics?.orders ?? 0} orders</strong></div>
          <div className="orders-bar-chart" role="img" aria-label="Daily orders bar chart">
            {salesDays.map((day) => (
              <div className="orders-bar-col" key={day.date} title={`${day.date}: ${day.orders} orders (${money(day.sales)})`}>
                <span className="orders-bar-fill" style={{ height: `${Math.max(4, day.orders / ordersMax * 100)}%` }} />
              </div>
            ))}
          </div>
          <div className="sales-axis">{salesDays.filter((_, index) => index === 0 || index === salesDays.length - 1 || index === Math.floor(salesDays.length / 2)).map((day) => <span key={day.date}>{new Date(`${day.date}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>)}</div>
        </section>
      </div>

      <div className="analytics-grid analytics-grid-3">
        <section className="panel analytics-methods-panel">
          <div className="analytics-panel-head"><div><h3>Payments by method</h3><p>Breakdown of settled bills</p></div><strong>{analytics?.paid_bills ?? 0} paid</strong></div>
          {paymentMethods.length ? (
            <div className="methods-breakdown">
              <svg className="methods-donut" viewBox="0 0 42 42" role="img" aria-label="Payments by method chart">
                <circle cx="21" cy="21" r="15.9155" fill="transparent" stroke="rgba(255,255,255,0.08)" strokeWidth="5" />
                {paymentMethods.reduce((acc, item, index) => {
                  const pct = (item.amount / paymentTotal) * 100
                  const dash = `${pct} ${100 - pct}`
                  const offset = 25 - acc.used
                  acc.used += pct
                  acc.nodes.push(
                    <circle
                      key={item.method}
                      cx="21"
                      cy="21"
                      r="15.9155"
                      fill="transparent"
                      stroke={methodColors[index % methodColors.length]}
                      strokeWidth="5"
                      strokeDasharray={dash}
                      strokeDashoffset={offset}
                    />
                  )
                  return acc
                }, { used: 0, nodes: [] }).nodes}
              </svg>
              <div className="methods-list">
                {paymentMethods.map((item, index) => {
                  const pct = Math.round((item.amount / paymentTotal) * 100)
                  return (
                    <div className="method-row" key={item.method}>
                      <span className="method-swatch" style={{ background: methodColors[index % methodColors.length] }} />
                      <div><strong>{item.method}</strong><small>{item.count} bill{item.count === 1 ? '' : 's'} · {pct}%</small></div>
                      <b>{money(item.amount)}</b>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : <p className="analytics-empty">No paid bills recorded in this period yet.</p>}
        </section>

        <section className="panel analytics-category-panel">
          <div className="analytics-panel-head"><div><h3>Sales by category</h3><p>Revenue share across menu categories</p></div></div>
          {categoryList.length ? categoryList.map((item) => (
            <div className="top-item" key={item.category}>
              <div><strong>{item.category}</strong><small>{item.quantity} sold</small><b>{money(item.revenue)}</b></div>
              <i><span style={{ width: `${item.revenue / categoryMax * 100}%` }} /></i>
            </div>
          )) : <p className="analytics-empty">No category sales recorded in this period yet.</p>}
        </section>

        <section className="panel analytics-items-panel">
          <div className="analytics-panel-head"><div><h3>Top dishes</h3><p>Most ordered items &amp; revenue</p></div></div>
          {(analytics?.top_items || []).length ? analytics.top_items.map((item, index) => (
            <div className="top-item" key={item.name}>
              <div><span className="top-item-rank">{String(index + 1).padStart(2, '0')}</span><strong>{item.name}</strong><b>{item.quantity} · {money(item.revenue)}</b></div>
              <i><span style={{ width: `${item.quantity / topItemMax * 100}%` }} /></i>
            </div>
          )) : <p className="analytics-empty">No orders in this period yet.</p>}
        </section>
      </div>

      <section className="panel analytics-orders-panel"><div className="analytics-panel-head"><div><h3>Daily activity</h3><p>Order count, paid bills, and collected sales by day</p></div></div><div className="analytics-table-wrap"><table><thead><tr><th>Date</th><th>Orders</th><th>Paid bills</th><th>Paid sales</th></tr></thead><tbody>{[...salesDays].reverse().map((day) => <tr key={day.date}><td>{new Date(`${day.date}T00:00:00`).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</td><td>{day.orders}</td><td>{day.bills ?? 0}</td><td>{money(day.sales)}</td></tr>)}</tbody></table></div></section>
    </section>}
    {tab === 'Menu' && <><form className="panel admin-form inline-form" onSubmit={createCategory}><h3>Categories</h3><input required minLength="2" value={categoryName} onChange={(event) => setCategoryName(event.target.value)} placeholder="New category" /><button className="button ghost">Add category</button><span>{categories.map((category) => category.name).join(' · ')}</span></form><form ref={productFormRef} className={`panel admin-form product-editor ${form.id ? 'editing' : ''}`} onSubmit={saveItem}><div className="product-editor-head"><div><span className="eyebrow">{form.id ? 'PRODUCT EDITOR' : 'MENU MANAGEMENT'}</span><h3>{form.id ? `Edit ${form.name}` : 'Add a menu item'}</h3><p>{form.id ? 'Update the details customers see on the menu.' : 'Add a dish to your menu with its price and details.'}</p></div>{form.id && <button type="button" aria-label="Cancel product editing" className="editor-close" onClick={resetItemForm}><X size={17} /></button>}</div><div className="admin-fields"><label>Dish name<input required placeholder="e.g. Masala dosa" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label><label>Category<select required value={form.category_id} onChange={(event) => setForm({ ...form, category_id: event.target.value })}><option value="">Choose category</option>{categories.map((cat) => <option value={cat.id} key={cat.id}>{cat.name}</option>)}</select></label><label>Price (₹)<input required type="number" min="0.01" step="0.01" placeholder="Price" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} /></label><label>Prep time (min)<input type="number" min="1" max="120" value={form.prep_time_minutes} onChange={(event) => setForm({ ...form, prep_time_minutes: event.target.value })} /></label><label className="product-description">Description<input placeholder="A short description for the menu" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label><label className="product-upload">Dish image<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => uploadImage(event.target.files?.[0])} /></label><label className="product-check"><input type="checkbox" checked={form.is_available} onChange={(event) => setForm({ ...form, is_available: event.target.checked })} /> Available to order</label><label className="product-check"><input type="checkbox" checked={form.is_veg} onChange={(event) => setForm({ ...form, is_veg: event.target.checked })} /> Vegetarian</label></div>{form.image_url && <img className="admin-preview" src={resolveImageUrl(form.image_url)} alt={`${form.name || 'Dish'} preview`} onError={(event) => applyFoodImageFallback(event, form.name, categories.find((category) => String(category.id) === String(form.category_id))?.name)} />}<div className="product-editor-actions"><button className="button primary" disabled={busy}>{busy ? 'Saving…' : form.id ? <><Pencil size={15} /> Save changes</> : <><Plus size={15} /> Add menu item</>}</button>{form.id && <button type="button" className="button ghost" onClick={resetItemForm}>Cancel</button>}</div></form><div className="menu-products-head"><div><h3>Menu products</h3><span>{items.filter((item) => item.is_available).length} available</span></div>{unavailableCount > 0 && <button className="button ghost small" type="button" onClick={() => setShowUnavailable((shown) => !shown)}>{showUnavailable ? 'Hide' : 'Show'} {unavailableCount} unavailable</button>}</div><div className="admin-list">{menuItems.map((item) => <article className="admin-row" key={item.id}><img src={resolveImageUrl(item.image_url)} alt="" onError={(event) => applyFoodImageFallback(event, item.name, item.category_name)} /><div><strong>{item.name}</strong><span>{item.category_name} · {money(item.price)} · {item.is_available ? 'Available' : 'Unavailable'}</span></div><button className="button ghost small" onClick={() => editItem(item)}><Pencil size={13} /> Edit product</button><button className="button danger small" onClick={() => run(() => adminApi.deleteMenuItem(item.id))}>Delete</button></article>)}</div></>}
    {tab === 'Tables' && <><form className="panel admin-form inline-form" onSubmit={createTable}><h3>Add a table</h3><input required value={tableName} onChange={(event) => setTableName(event.target.value)} placeholder="Table name, e.g. Table 11" /><button className="button primary">Create table</button></form><div className="admin-list">{tables.map((table) => <article className="admin-row" key={table.id}><div className="table-symbol">{table.table_number.slice(-2)}</div><div><strong>{table.table_number}</strong><span>{table.current_status} · capacity {table.capacity} · {table.qr_code_identifier}</span></div>{table.activation_status === 'PENDING' && <><button className="button primary small" onClick={() => run(() => staffApi.approveTable(table.id))}>Approve menu</button><button className="button ghost small" onClick={() => run(() => staffApi.declineTable(table.id))}>Decline</button></>}{table.activation_status === 'APPROVED' && <button className="button ghost small" onClick={() => run(() => staffApi.resetTable(table.id))}>Reset session</button>}<button className="button ghost small" onClick={() => editTable(table)}>Edit details</button><button className="button ghost small" onClick={() => qrDownload(table)}>Download QR</button><button className="button ghost small" onClick={() => toggleTable(table)}>{table.is_active ? 'Deactivate' : 'Activate'}</button><a className="button ghost small" href={table.qr_url} target="_blank" rel="noreferrer">Open menu</a></article>)}</div></>}
    {tab === 'Team' && <><div className="panel-heading"><div><h3>Team roster</h3><p>Manage roles and sign-in access for cafe staff.</p></div><button className="button primary" onClick={() => setTab('Accounts')}>Add an account</button></div><div className="admin-list">{staff.map((user) => <article className="admin-row" key={user.id}><div><strong>{user.full_name}</strong><span>{user.email} · {user.role} · {user.is_active ? 'Active' : 'Inactive'}</span></div><button className="button ghost small" onClick={() => editStaff(user)}>Edit</button><button className="button ghost small" onClick={() => toggleStaff(user)}>{user.is_active ? 'Deactivate' : 'Activate'}</button></article>)}</div>{!staff.length && <div className="panel empty">No team accounts yet.</div>}</>}
    {tab === 'Accounts' && <section className="account-section"><div className="account-intro"><span className="eyebrow">Access management</span><h2>Create a team sign-in</h2><p>Set up an account for floor staff, kitchen, or another administrator.</p></div><form className="panel admin-form account-form" onSubmit={createStaff}><div className="admin-fields"><label>Full name<input required minLength="2" value={member.full_name} onChange={(event) => setMember({ ...member, full_name: event.target.value })} placeholder="e.g. Asha Patil" /></label><label>Email address<input required type="email" value={member.email} onChange={(event) => setMember({ ...member, email: event.target.value })} placeholder="name@cafe.com" /></label><label>Temporary password<input required minLength="6" type="password" value={member.password} onChange={(event) => setMember({ ...member, password: event.target.value })} placeholder="At least 6 characters" /></label><label>Access role<select value={member.role} onChange={(event) => setMember({ ...member, role: event.target.value })}><option value="STAFF">Floor staff</option><option value="KITCHEN">Kitchen</option><option value="ADMIN">Administrator</option></select></label></div><button className="button primary" disabled={busy}>Create account</button></form><div className="account-footnote">Accounts are created by an administrator and can be managed from the Team roster.</div></section>}
    {tab === 'Orders' && <><div className="filters"><select value={orderFilter} onChange={(event) => setOrderFilter(event.target.value)}><option>All</option>{['PLACED', 'ACCEPTED', 'PREPARING', 'READY', 'SERVED', 'COMPLETED', 'REJECTED', 'CANCELLED'].map((status) => <option key={status}>{status}</option>)}</select><input type="date" value={orderDate} onChange={(event) => setOrderDate(event.target.value)} /><button onClick={() => { setOrderFilter('All'); setOrderDate('') }}>Clear filters</button></div><div className="panel table-wrap"><table><thead><tr><th>Order</th><th>Table</th><th>Status</th><th>Total</th><th>Created</th><th>Details</th></tr></thead><tbody>{orders.filter((order) => (orderFilter === 'All' || order.status === orderFilter) && (!orderDate || new Date(order.created_at).toISOString().slice(0, 10) === orderDate)).map((order) => <tr key={order.id}><td>{order.order_number}</td><td>{order.table_number}</td><td>{order.status}</td><td>{money(order.total_amount)}</td><td>{new Date(order.created_at).toLocaleString()}</td><td><details><summary>View</summary><div>{order.items.map((item) => <p key={item.id}>{item.quantity} × {item.item_name} — {money(item.total_price)}</p>)}{order.special_instructions && <p>Note: {order.special_instructions}</p>}<strong>Status history</strong>{order.history.map((entry) => <p key={entry.id}>{entry.new_status} · {new Date(entry.changed_at).toLocaleString()} {entry.remarks && `· ${entry.remarks}`}</p>)}</div></details></td></tr>)}</tbody></table></div></>}
    {tab === 'Bills' && <div className="panel table-wrap"><table><thead><tr><th>Bill</th><th>Order</th><th>Table</th><th>Amount</th><th>Status</th><th>Method</th><th>Paid at</th></tr></thead><tbody>{bills.map((bill) => <tr key={bill.id}><td>{bill.bill_number}</td><td>{bill.order_number}</td><td>{bill.table_number}</td><td>{money(bill.total_amount)}</td><td>{bill.payment_status}</td><td>{bill.payment_method || '—'}</td><td>{bill.paid_at ? new Date(bill.paid_at).toLocaleString() : '—'}</td></tr>)}</tbody></table></div>}
    {tab === 'Settings' && <section className="settings-grid">
      <form className="panel admin-form" onSubmit={saveBillSettings}>
        <div className="panel-heading"><div><h3>Bill &amp; receipt format</h3><p>Customize the business name, labels, and footer printed on customer receipts.</p></div></div>
        <div className="admin-fields">
          <label>Cafe / Business name<input required maxLength={120} value={billSettings.cafe_name || ''} onChange={(e) => setBillSettings({ ...billSettings, cafe_name: e.target.value })} placeholder="e.g. SIP & SOCIAL" /></label>
          <label>Receipt title<input required maxLength={80} value={billSettings.receipt_title || ''} onChange={(e) => setBillSettings({ ...billSettings, receipt_title: e.target.value })} placeholder="e.g. SALES RECEIPT" /></label>
          <label>Tax label<input required maxLength={40} value={billSettings.tax_label || ''} onChange={(e) => setBillSettings({ ...billSettings, tax_label: e.target.value })} placeholder="e.g. GST" /></label>
          <label>GSTIN (optional)<input maxLength={40} value={billSettings.gstin || ''} onChange={(e) => setBillSettings({ ...billSettings, gstin: e.target.value })} placeholder="e.g. 27AABCF1234M1Z5" /></label>
          <label className="product-description">Footer line 1<input maxLength={200} value={billSettings.footer_line_1 || ''} onChange={(e) => setBillSettings({ ...billSettings, footer_line_1: e.target.value })} placeholder="Thank you for dining with us." /></label>
          <label className="product-description">Footer line 2 / Website<input maxLength={200} value={billSettings.footer_line_2 || ''} onChange={(e) => setBillSettings({ ...billSettings, footer_line_2: e.target.value })} placeholder="Visit our website - ..." /></label>
          <label className="product-check"><input type="checkbox" checked={Boolean(billSettings.show_bill_number)} onChange={(e) => setBillSettings({ ...billSettings, show_bill_number: e.target.checked })} /> Show bill number</label>
          <label className="product-check"><input type="checkbox" checked={Boolean(billSettings.show_gstin)} onChange={(e) => setBillSettings({ ...billSettings, show_gstin: e.target.checked })} /> Show GSTIN</label>
          <label className="product-check"><input type="checkbox" checked={Boolean(billSettings.show_payment_method)} onChange={(e) => setBillSettings({ ...billSettings, show_payment_method: e.target.checked })} /> Show payment method</label>
        </div>
        {settingsSaved && <p className="settings-saved">{settingsSaved}</p>}
        <button className="button primary" disabled={busy}>{busy ? 'Saving…' : 'Save receipt settings'}</button>
      </form>
      <div className="panel settings-preview-panel">
        <div className="panel-heading"><div><h3>Live receipt preview</h3><p>This is how printed bills will look.</p></div></div>
        <div className="settings-preview-stage">
          <ReceiptBody bill={previewBill} settings={billSettings} />
        </div>
      </div>
    </section>}
  </main>
}


