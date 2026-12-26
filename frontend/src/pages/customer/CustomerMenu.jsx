import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Info, Minus, Plus, Search, ShoppingBag, Trash2, X } from 'lucide-react'
import { customerApi } from '../../api/services'
import { extractErrorMessage, resolveImageUrl } from '../../api/client'
import ItemCustomizeModal from '../../components/customer/ItemCustomizeModal'
import TableWaitingScreen from '../../components/customer/TableWaitingScreen'
import { useWebSocket } from '../../hooks/useWebSocket'
import { applyFoodImageFallback } from '../../utils/foodImageFallback'
import BrandLoader from '../../components/common/BrandLoader'
import BrandTicker from '../../components/common/BrandTicker'

const money = (value) => `₹${Number(value || 0).toFixed(2)}`

const quips = [
  ['maggi', ['A little slurp therapy never hurt anyone.', 'Your fork called. It is ready for the noodle life.', 'Comfort food with main-character energy.']],
  ['nachos', ['Crunch first. Questions later.', 'Built for sharing. Emotionally, that is up to you.', 'One more chip? You know the answer.']],
  ['mithai', ['Save room? That plan was adorable.', 'A sweet ending with absolutely no regrets.', 'Dessert is a very reasonable life choice.']],
  ['chillers', ['Sip happens. Make it a good one.', 'Cool, calm, and suspiciously easy to finish.', 'Your afternoon called. It wants this.']],
  ['chai', ['A warm hug, with better timing.', 'Best enjoyed slowly. We both know you will not.', 'Chai time is always the right time.']],
  ['coffee', ['Productivity may improve. So may your mood.', 'A little bean-powered brilliance.', 'Your next great idea is probably in here.']],
  ['default', ['Good taste looks good on you.', 'A crowd-pleaser with excellent table manners.', 'Go on, make this the star of your order.']],
]
function dishQuip(item) {
  const category = (item.category_name || '').toLowerCase()
  const name = (item.name || '').toLowerCase()
  const group = quips.find(([key]) => key !== 'default' && (category.includes(key) || name.includes(key))) || quips.at(-1)
  const hash = [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0)
  return group[1][hash % group[1].length]
}

export default function CustomerMenu() {
  const { tableId: qrId } = useParams()
  const navigate = useNavigate()
  const [table, setTable] = useState(null)
  const [items, setItems] = useState([])
  const [categories, setCategories] = useState([])
  const [category, setCategory] = useState('All')
  const [search, setSearch] = useState('')
  const [cart, setCart] = useState([])
  const [cartOpen, setCartOpen] = useState(false)
  const [instructions, setInstructions] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [customizing, setCustomizing] = useState(null)
  const [infoItemId, setInfoItemId] = useState(null)
  const [requestBusy, setRequestBusy] = useState(false)

  const requestActivation = useCallback(async () => {
    setRequestBusy(true)
    setError('')
    try {
      const updated = await customerApi.requestTableActivation(qrId)
      setTable(updated)
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setRequestBusy(false)
    }
  }, [qrId])

  useEffect(() => {
    let active = true
    setTable(null)
    setItems([])
    setCategories([])
    setError('')
    customerApi.getTable(qrId)
      .then(async (nextTable) => {
        if (!active) return
        if (nextTable.activation_status === 'IDLE') {
          try {
            const requested = await customerApi.requestTableActivation(qrId)
            if (active) setTable(requested)
            return
          } catch (err) {
            if (active) setError(extractErrorMessage(err))
          }
        }
        if (active) setTable(nextTable)
      })
      .catch((err) => active && setError(extractErrorMessage(err)))
    return () => { active = false }
  }, [qrId])

  useEffect(() => {
    if (!table || table.activation_status !== 'APPROVED' || items.length > 0) return
    let active = true
    Promise.all([customerApi.getCategories(), customerApi.getMenu({ include_unavailable: false })])
      .then(([nextCategories, nextItems]) => {
        if (!active) return
        setCategories(nextCategories)
        setItems(nextItems.filter((item) => item.is_available))
      })
      .catch((err) => active && setError(extractErrorMessage(err)))
    return () => { active = false }
  }, [table, items.length])

  useWebSocket(`/ws/table/${encodeURIComponent(qrId)}`, {
    onMessage: (message) => {
      if (message.event?.startsWith('table.') && message.data?.qr_code_identifier === qrId) {
        setTable(message.data)
      }
    },
  })

  useEffect(() => {
    if (!table || table.activation_status === 'APPROVED') return
    const timer = window.setInterval(() => {
      customerApi.getTable(qrId).then(setTable).catch(() => {})
    }, 4000)
    return () => window.clearInterval(timer)
  }, [table, qrId])

  const visible = useMemo(() => items.filter((item) => (category === 'All' || item.category_name === category) && `${item.name} ${item.description}`.toLowerCase().includes(search.toLowerCase())), [items, category, search])
  const count = cart.reduce((sum, item) => sum + item.quantity, 0)
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const add = (item, customization = null) => {
    const row = customization || { menu_item_id: item.id, name: item.name, image_url: item.image_url, unit_price: item.price, quantity: 1, customization: null, special_instructions: null }
    const cartKey = `${item.id}:${JSON.stringify(row.customization || {})}:${row.special_instructions || ''}`
    setCart((current) => {
      const found = current.find((cartItem) => cartItem.cartKey === cartKey)
      return found ? current.map((cartItem) => cartItem.cartKey === cartKey ? { ...cartItem, quantity: cartItem.quantity + row.quantity } : cartItem) : [...current, { id: item.id, cartKey, name: row.name, image_url: row.image_url, price: row.unit_price, quantity: row.quantity, customization: row.customization, special_instructions: row.special_instructions }]
    })
  }
  const updateQuantity = (cartKey, delta) => setCart((current) => current.map((item) => item.cartKey === cartKey ? { ...item, quantity: item.quantity + delta } : item).filter((item) => item.quantity > 0))

  const checkout = async () => {
    if (!cart.length || busy) return
    setBusy(true)
    setError('')
    try {
      const order = await customerApi.placeOrder({
        qr_identifier: qrId,
        items: cart.map((item) => ({ menu_item_id: item.id, quantity: item.quantity, customization: item.customization, special_instructions: item.special_instructions })),
        special_instructions: instructions.trim() || null,
        client_request_id: globalThis.crypto?.randomUUID?.(),
      })
      navigate(`/order/${order.id}?table=${encodeURIComponent(qrId)}`)
    } catch (err) {
      setError(extractErrorMessage(err))
      setBusy(false)
    }
  }

  if (error && !table) return <main className="customer invalid">{error}<p><Link to="/">Return home</Link></p></main>
  if (!table) return <BrandLoader message="Checking your table…" />
  if (table.activation_status !== 'APPROVED') {
    return <TableWaitingScreen table={table} busy={requestBusy} error={error} onRetry={requestActivation} />
  }
  return (
    <main className="customer">
      <header className="customer-header"><Link className="brand" to="/"><div className="brand-mark">S</div><div><strong>SIP &amp; SOCIAL</strong><span>SIP | SOCIALIZE | SAVOUR</span></div></Link><div className="customer-table-label">Your table <strong>{table.table_number}</strong></div><button className="cart-button" onClick={() => setCartOpen(true)}><ShoppingBag /><b>{count}</b></button></header><BrandTicker />
      <section className="menu-hero"><p>Seated at <span className="open-pill">{table.table_number}</span></p><h1>SIP | SOCIALIZE |<br /><em>SAVOUR.</em></h1><div className="menu-hero-row"><span>Browse the menu, tailor a dish if you like, and send it to the kitchen from this table.</span><label className="search"><Search size={18} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search the menu" /></label></div></section>
      <div className="category-strip">{['All', ...categories.map((item) => item.name)].map((item) => <button className={category === item ? 'active' : ''} key={item} onClick={() => setCategory(item)}>{item}</button>)}</div>
      {error && <p role="alert" className="error-message">{error}</p>}
      <section className="menu-grid">{!visible.length && <div className="menu-empty"><strong>Nothing matches that search.</strong><span>Try another word, or switch back to All.</span></div>}{visible.map((item, index) => <article className={`menu-card ${infoItemId === item.id ? 'info-open' : ''}`} key={item.id} style={{ '--card-index': index % 12 }}><div className="menu-image-wrap"><img loading="lazy" decoding="async" src={resolveImageUrl(item.image_url)} alt={item.name} onError={(event) => applyFoodImageFallback(event, item.name, item.category_name)} /><span className="dish-tag">{item.is_veg ? 'VEG' : 'CHEF PICK'}</span><button className="menu-info-toggle" aria-label={`More about ${item.name}`} aria-expanded={infoItemId === item.id} onClick={() => setInfoItemId((current) => current === item.id ? null : item.id)}><Info size={16} /></button></div><div className="menu-item-popover"><span className="menu-category">{item.category_name}</span><h3>{item.name}</h3><p>{item.description || 'A cafe favourite, made fresh for your table.'}</p><strong className="menu-item-quip">{dishQuip(item)}</strong></div><div className="menu-card-content"><span className="menu-category">{item.category_name}</span><h3>{item.name}</h3><p>{item.description}</p><div className="menu-card-bottom"><strong>{money(item.price)}</strong><button onClick={() => item.customization_options?.length ? setCustomizing(item) : add(item)}><Plus size={16} /> {item.customization_options?.length ? 'Customize' : 'Add'}</button></div></div></article>)}</section>
      {cart.length > 0 && (
        <section className="order-dock" aria-label="Current order">
          <div className="order-dock-summary">
            <ShoppingBag size={20} />
            <div>
              <strong>{count} {count === 1 ? 'item' : 'items'} · {money(subtotal)}</strong>
              <span>{cart.slice(0, 2).map((item) => `${item.quantity}× ${item.name}`).join(' · ')}{cart.length > 2 ? ` · +${cart.length - 2} more` : ''}</span>
            </div>
          </div>
          <div className="order-dock-actions">
            <button className="order-dock-review" onClick={() => setCartOpen(true)}>View cart</button>
            <button className="order-dock-place" onClick={checkout} disabled={busy}>{busy ? 'Placing…' : 'Place order'}</button>
          </div>
        </section>
      )}
      {customizing && <ItemCustomizeModal item={customizing} onClose={() => setCustomizing(null)} onAdd={(row) => add(customizing, row)} />}
      {cartOpen && <div className="cart-drawer-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setCartOpen(false)}><aside className="cart-drawer"><div className="cart-head"><h2>Your order <span>{count} {count === 1 ? 'item' : 'items'} for {table.table_number}</span></h2><button className="icon-button" onClick={() => setCartOpen(false)} aria-label="Close cart"><X /></button></div>
        <div className="cart-items">{cart.map((item) => <div className="cart-item" key={item.cartKey}><img src={resolveImageUrl(item.image_url)} alt="" onError={(event) => applyFoodImageFallback(event, item.name)} /><div><strong>{item.name}</strong><span>{money(item.price)}{item.customization && ` · ${Object.values(item.customization).flat().join(', ')}`}</span></div><div className="quantity"><button onClick={() => updateQuantity(item.cartKey, -1)}><Minus /></button><b>{item.quantity}</b><button onClick={() => updateQuantity(item.cartKey, 1)}><Plus /></button></div><button className="remove" onClick={() => setCart((current) => current.filter((row) => row.cartKey !== item.cartKey))}><Trash2 /></button></div>)}{!cart.length && <p className="empty">Your cart is empty.</p>}</div>
        <textarea value={instructions} onChange={(event) => setInstructions(event.target.value)} placeholder="Special instructions (optional)" />
        {error && <p role="alert" className="error-message">{error}</p>}<div className="cart-total"><span>Subtotal · tax calculated at checkout</span><strong>{money(subtotal)}</strong></div><button className="button primary full" disabled={!cart.length || busy} onClick={checkout}>{busy ? 'Placing order…' : 'Place order'}</button>
      </aside></div>}
    </main>
  )
}
