import { useCallback, useEffect, useState } from 'react'
import { Check, RotateCcw, Sparkles, X } from 'lucide-react'
import { extractErrorMessage } from '../../api/client'
import { staffApi } from '../../api/services'
import { useWebSocket } from '../../hooks/useWebSocket'

export default function TableManagement() {
  const [tables, setTables] = useState([])
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)

  const refresh = useCallback(() => {
    staffApi.getTables().then(setTables).catch((err) => setError(extractErrorMessage(err)))
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  useWebSocket('/ws/staff', {
    onMessage: (message) => {
      if (message.event?.startsWith('table.') || message.event?.startsWith('order.')) {
        refresh()
      }
    },
  })

  const act = async (tableId, fn) => {
    setBusyId(tableId)
    setError('')
    try {
      const updated = await fn(tableId)
      setTables((current) => current.map((row) => (row.id === updated.id ? updated : row)))
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  const pendingTables = tables.filter((table) => table.activation_status === 'PENDING')

  return (
    <section className="page">
      {error && <p role="alert" className="error-message">{error}</p>}

      {pendingTables.length > 0 && (
        <div className="panel table-requests-panel">
          <div className="panel-heading">
            <div>
              <h3><Sparkles size={16} /> Table activation requests</h3>
              <p>Guests at these tables scanned the QR code and are waiting for menu access.</p>
            </div>
            <span className="status placed">{pendingTables.length} pending</span>
          </div>
          <div className="table-requests-list">
            {pendingTables.map((table) => (
              <div className="table-request-row" key={table.id}>
                <div>
                  <strong>{table.table_number}</strong>
                  <span>
                    Capacity {table.capacity} · Requested{' '}
                    {table.activation_requested_at
                      ? new Date(table.activation_requested_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      : 'just now'}
                  </span>
                </div>
                <div className="table-request-actions">
                  <button
                    type="button"
                    className="button primary small"
                    disabled={busyId === table.id}
                    onClick={() => act(table.id, staffApi.approveTable)}
                  >
                    <Check size={14} /> Approve menu
                  </button>
                  <button
                    type="button"
                    className="button ghost small"
                    disabled={busyId === table.id}
                    onClick={() => act(table.id, staffApi.declineTable)}
                  >
                    <X size={14} /> Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="table-card-grid">
        {tables.map((table) => {
          const isPending = table.activation_status === 'PENDING'
          const isApproved = table.activation_status === 'APPROVED'
          const statusClass =
            isPending
              ? 'placed'
              : table.current_status.toLowerCase() === 'available'
                ? 'served'
                : 'accepted'
          return (
            <article className={`table-card ${isPending ? 'is-pending' : ''}`} key={table.id}>
              <div className="table-card-head">
                <div className="table-symbol">{table.table_number.slice(-2)}</div>
                <span className={`status ${statusClass}`}>{table.current_status}</span>
              </div>
              <h3>{table.table_number}</h3>
              <div className="table-facts">
                <span>{table.active_orders_count} active orders</span>
                <strong>Capacity {table.capacity}</strong>
              </div>
              <div className="table-actions">
                <small>QR identifier</small>
                <strong>{table.qr_code_identifier}</strong>
              </div>
              <div className="table-card-controls">
                {isPending && (
                  <>
                    <button
                      type="button"
                      className="button primary small"
                      disabled={busyId === table.id}
                      onClick={() => act(table.id, staffApi.approveTable)}
                    >
                      <Check size={14} /> Approve
                    </button>
                    <button
                      type="button"
                      className="button ghost small"
                      disabled={busyId === table.id}
                      onClick={() => act(table.id, staffApi.declineTable)}
                    >
                      <X size={14} /> Decline
                    </button>
                  </>
                )}
                {isApproved && (
                  <button
                    type="button"
                    className="button ghost small"
                    disabled={busyId === table.id}
                    onClick={() => act(table.id, staffApi.resetTable)}
                  >
                    <RotateCcw size={14} /> Reset table
                  </button>
                )}
                {!isPending && !isApproved && table.is_active && (
                  <button
                    type="button"
                    className="button ghost small"
                    disabled={busyId === table.id}
                    onClick={() => act(table.id, staffApi.approveTable)}
                  >
                    <Check size={14} /> Activate menu
                  </button>
                )}
              </div>
            </article>
          )
        })}
        {!tables.length && !error && <div className="panel empty">Loading tables…</div>}
      </div>
    </section>
  )
}
