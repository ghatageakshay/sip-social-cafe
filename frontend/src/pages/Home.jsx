import { Link } from 'react-router-dom'
import { ArrowRight, Clock3, QrCode, Sparkles } from 'lucide-react'
import BrandTicker from '../components/common/BrandTicker'

const tables = Array.from({ length: 10 }, (_, index) => ({
  name: `Table ${String(index + 1).padStart(2, '0')}`,
  qrId: `TBL-${String(index + 1).padStart(2, '0')}`,
}))

const highlights = [
  { icon: QrCode, title: 'Order from your seat', copy: 'Open the menu for your table. No account, no queue at the counter.' },
  { icon: Sparkles, title: 'Made for the table', copy: 'Add dishes, note preferences, and send the order straight to the floor.' },
  { icon: Clock3, title: 'Follow it live', copy: 'Watch the kitchen move your order from placed to served, then settle the bill.' },
]

export default function Home() {
  return (
    <main className="home table-picker-page">
      <nav className="home-nav">
        <Link className="brand home-brand" to="/">
          <div className="brand-mark">S</div>
          <div><strong>SIP &amp; SOCIAL</strong><span>SIP | SOCIALIZE | SAVOUR</span></div>
        </Link>
        <div className="home-nav-actions">
          <Link className="about-nav-link" to="/about">About us</Link>
          <Link className="button ghost" to="/login">Team sign in <ArrowRight size={15} /></Link>
        </div>
      </nav>
      <BrandTicker />
      <section className="table-picker">
        <div className="table-picker-heading">
          <span className="eyebrow"><QrCode size={15} /> Table service</span>
          <h1>Choose your <em>table.</em></h1>
          <p>At the cafe, scan the QR on your table. Here, pick the same table to open its menu, place an order, and follow it through to the bill.</p>
        </div>
        <div className="home-highlights">
          {highlights.map(({ icon: Icon, title, copy }) => (
            <article key={title}>
              <Icon size={16} />
              <strong>{title}</strong>
              <span>{copy}</span>
            </article>
          ))}
        </div>
        <div className="table-picker-grid" aria-label="Choose a table to open its menu">
          {tables.map((table, index) => (
            <Link className="table-picker-card" to={`/menu/${table.qrId}`} key={table.qrId} style={{ '--stagger': index }}>
              <span className="table-picker-number">{String(index + 1).padStart(2, '0')}</span>
              <span className="table-picker-name">{table.name}</span>
              <span className="table-picker-open">Open menu <ArrowRight size={14} /></span>
            </Link>
          ))}
        </div>
        <p className="table-picker-note">Each table keeps its own menu, cart, and bill. Staff and kitchen sign in separately.</p>
      </section>
    </main>
  )
}
