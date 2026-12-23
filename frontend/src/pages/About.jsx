import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ArrowUpRight, Armchair, Coffee, MapPin, Utensils } from 'lucide-react'
import BrandTicker from '../components/common/BrandTicker'

const listings = {
  swiggy: 'https://www.swiggy.com/city/sangli/sip-and-social-pearl-enclave-vishrambag-rest1148471',
  district: 'https://www.district.in/dining/sangli/sip-social-2-sangli-locality',
  maps: 'https://www.google.com/maps/search/?api=1&query=Sip+%26+Social+Pearl+Enclave+Vishrambag+Sangli',
}

const steps = [
  { n: '01', title: 'Take your table', copy: 'Choose the table you are seated at. That opens the menu tied to your QR.' },
  { n: '02', title: 'Send the order', copy: 'Add dishes, adjust them, and place the order. The floor and kitchen pick it up from there.' },
  { n: '03', title: 'Stay with the meal', copy: 'Follow status live, order more if you like, then request the bill once you have been served.' },
]

export default function About() {
  return (
    <main className="about-page">
      <nav className="home-nav">
        <Link className="brand home-brand" to="/">
          <div className="brand-mark">S</div>
          <div><strong>SIP &amp; SOCIAL</strong><span>SIP | SOCIALIZE | SAVOUR</span></div>
        </Link>
        <Link className="button ghost" to="/"><ArrowLeft size={15} /> Choose a table</Link>
      </nav>
      <BrandTicker />
      <div className="about-content">
        <header className="about-intro">
          <span className="eyebrow">A little about us</span>
          <h1>Good food.<br /><em>Better company.</em></h1>
          <p>SIP &amp; SOCIAL is a cafe in Vishrambag, Sangli. Come for a slow coffee, a shared plate, or a table that stays yours for the evening. Ordering happens from the seat, so the conversation does not have to pause.</p>
        </header>
        <section className="about-details" aria-label="Cafe information">
          <article className="about-card about-location">
            <div className="about-icon"><MapPin size={20} /></div>
            <span className="eyebrow">FIND US</span>
            <h2>In Vishrambag</h2>
            <p>Shop 1–2, Pearl Enclave, Ward 2, Vishrambag, Vidya Nagar, MSCB Road, Sangli.</p>
            <a className="about-text-link" href={listings.maps} target="_blank" rel="noreferrer">Open directions <ArrowUpRight size={15} /></a>
          </article>
          <article className="about-card">
            <div className="about-icon"><Utensils size={20} /></div>
            <span className="eyebrow">ON THE MENU</span>
            <h2>A mix of flavours</h2>
            <p>North Indian and Continental plates sit beside cafe favourites. Browse by category, then tailor a dish before it reaches the kitchen.</p>
          </article>
          <article className="about-card">
            <div className="about-icon"><Armchair size={20} /></div>
            <span className="eyebrow">COME ON IN</span>
            <h2>Indoor seating</h2>
            <p>Indoor seating at the Vishrambag location. Pick your table to open its menu and start the same order you would place from the QR.</p>
            <Link className="about-text-link" to="/">Choose a table <ArrowRight size={15} /></Link>
          </article>
        </section>
        <section className="about-steps" aria-label="How table ordering works">
          <div className="about-steps-head">
            <Coffee size={16} />
            <div>
              <span className="eyebrow">AT THE TABLE</span>
              <h2>How an evening moves</h2>
            </div>
          </div>
          <ol>
            {steps.map((step) => (
              <li key={step.n}>
                <span>{step.n}</span>
                <strong>{step.title}</strong>
                <p>{step.copy}</p>
              </li>
            ))}
          </ol>
        </section>
        <section className="about-visit">
          <div>
            <span className="eyebrow">SIP | SOCIALIZE | SAVOUR</span>
            <h2>Start at your table.</h2>
            <p>Open the menu for your table, place the order, and stay with it until the bill.</p>
          </div>
          <Link className="button primary" to="/">Choose a table <ArrowUpRight size={16} /></Link>
        </section>
        <footer className="about-sources">
          <span>More details</span>
          <a href={listings.swiggy} target="_blank" rel="noreferrer">Swiggy listing <ArrowUpRight size={13} /></a>
          <a href={listings.district} target="_blank" rel="noreferrer">District listing <ArrowUpRight size={13} /></a>
          <a href={listings.maps} target="_blank" rel="noreferrer">Google Maps <ArrowUpRight size={13} /></a>
        </footer>
      </div>
    </main>
  )
}
