import { useCallback, useEffect, useState } from 'react'
import { extractErrorMessage } from '../../api/client'
import { staffApi } from '../../api/services'

export default function TableManagement() {
  const [tables, setTables] = useState([])
  const [error, setError] = useState('')
  const refresh = useCallback(() => staffApi.getTables().then(setTables).catch((err) => setError(extractErrorMessage(err))), [])
  useEffect(() => { refresh() }, [refresh])
  return <section className="page">{error && <p role="alert" className="error-message">{error}</p>}<div className="table-card-grid">{tables.map((table) => <article className="table-card" key={table.id}>
    <div className="table-card-head"><div className="table-symbol">{table.table_number.slice(-2)}</div><span className={`status ${table.current_status.toLowerCase() === 'available' ? 'served' : 'accepted'}`}>{table.current_status}</span></div><h3>{table.table_number}</h3>
    <div className="table-facts"><span>{table.active_orders_count} active orders</span><strong>Capacity {table.capacity}</strong></div><div className="table-actions"><small>QR identifier</small><strong>{table.qr_code_identifier}</strong></div>
  </article>)}{!tables.length && !error && <div className="panel empty">Loading tables…</div>}</div></section>
}
