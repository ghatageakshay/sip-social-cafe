export default function BrandTicker() {
  return <div className="brand-ticker" aria-hidden="true"><div className="brand-ticker-track">{Array.from({ length: 4 }, (_, index) => <span key={index}>SIP <i>✦</i> SOCIALIZE <i>✦</i> SAVOUR <i>✦</i> SIP &amp; SOCIAL <i>✦</i></span>)}</div></div>
}
