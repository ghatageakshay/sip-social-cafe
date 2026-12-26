import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Coffee, RefreshCw, Sparkles } from 'lucide-react'
import BrandTicker from '../common/BrandTicker'

const warmMessages = [
  'Warming up your table and getting the menu ready for you…',
  'Our floor team has received your table request and will confirm it in a moment.',
  'Brewing a fresh start — your menu will appear automatically once staff approves.',
  'Settle in and relax. Good coffee and great company are worth a brief pause.',
]

export default function TableWaitingScreen({ table, busy, error, onRetry }) {
  const [messageIndex, setMessageIndex] = useState(0)
  const isDeclined = table?.activation_status === 'DECLINED'

  useEffect(() => {
    if (isDeclined) return
    const timer = window.setInterval(() => {
      setMessageIndex((current) => (current + 1) % warmMessages.length)
    }, 3600)
    return () => window.clearInterval(timer)
  }, [isDeclined])

  return (
    <main className="customer table-wait-page">
      <header className="customer-flow-header">
        <Link className="brand" to="/">
          <div className="brand-mark">S</div>
          <div>
            <strong>SIP &amp; SOCIAL</strong>
            <span>SIP | SOCIALIZE | SAVOUR</span>
          </div>
        </Link>
        <div className="customer-table-label">
          Table <strong>{table.table_number}</strong>
        </div>
      </header>
      <BrandTicker />

      <section className="table-wait-shell" aria-live="polite">
        <div className="table-wait-card">
          <div className={`coffee-cup-stage ${isDeclined ? 'is-paused' : ''}`} aria-hidden="true">
            <div className="coffee-steam">
              <span />
              <span />
              <span />
            </div>
            <svg className="coffee-cup-svg" viewBox="0 0 180 150" fill="none" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <clipPath id="coffeeCupClip">
                  <path d="M40 36 H124 L116 98 C114 112 102 120 82 120 C62 120 50 112 48 98 Z" />
                </clipPath>
                <linearGradient id="coffeeLiquidGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#d99a4e" />
                  <stop offset="28%" stopColor="#8c4a21" />
                  <stop offset="100%" stopColor="#3b1d0d" />
                </linearGradient>
              </defs>

              {/* Saucer */}
              <ellipse cx="82" cy="130" rx="58" ry="10" fill="#2c251c" stroke="#6d5637" strokeWidth="2" />
              <ellipse cx="82" cy="128" rx="38" ry="5" fill="#1b1712" />

              {/* Cup interior */}
              <path
                d="M40 36 H124 L116 98 C114 112 102 120 82 120 C62 120 50 112 48 98 Z"
                fill="#1d1813"
              />

              {/* Rising coffee liquid */}
              <g clipPath="url(#coffeeCupClip)">
                <g className="coffee-fill-level">
                  <rect x="34" y="34" width="96" height="96" fill="url(#coffeeLiquidGrad)" />
                  <path
                    className="coffee-wave"
                    d="M32 36 Q48 30 64 36 T96 36 T128 36 T160 36 V48 H32 Z"
                    fill="#e7b973"
                    opacity="0.82"
                  />
                </g>
              </g>

              {/* Cup rim & outline */}
              <path
                d="M40 36 H124 L116 98 C114 112 102 120 82 120 C62 120 50 112 48 98 Z"
                stroke="#e5c879"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <ellipse cx="82" cy="36" rx="42" ry="7" fill="none" stroke="#e5c879" strokeWidth="2.5" />

              {/* Cup handle */}
              <path
                d="M122 48 C142 48 146 84 119 88"
                stroke="#e5c879"
                strokeWidth="4"
                strokeLinecap="round"
                fill="none"
              />
            </svg>
          </div>

          <span className="eyebrow">
            {isDeclined ? <Coffee size={14} /> : <Sparkles size={14} />}
            {isDeclined ? 'Table not confirmed' : `${table.table_number} · Awaiting staff`}
          </span>

          <h1>
            {isDeclined
              ? 'We could not confirm this table yet.'
              : 'Hold tight — we are opening your table.'}
          </h1>

          <p className="table-wait-message">
            {isDeclined
              ? 'To keep table ordering reserved for seated guests, our team needs to approve your request. If you are at the table, tap below to send the request again.'
              : warmMessages[messageIndex]}
          </p>

          {error && (
            <p className="error-message" role="alert">
              {error}
            </p>
          )}

          <div className="table-wait-actions">
            {isDeclined ? (
              <button type="button" className="button primary" disabled={busy} onClick={onRetry}>
                <RefreshCw size={15} /> {busy ? 'Sending request…' : 'Request table again'}
              </button>
            ) : (
              <div className="table-wait-pill">
                <span className="table-wait-dot" />
                Activation request sent to staff for {table.table_number}
              </div>
            )}
            <Link className="button ghost" to="/">
              <ArrowLeft size={15} /> Choose another table
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}
