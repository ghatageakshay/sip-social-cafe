import { statusLabel } from '../../utils/format'

export default function StatusBadge({ status }) {
  if (!status) return null
  const cls = String(status).toLowerCase()
  return <span className={`badge badge-${cls}`}>{statusLabel(status)}</span>
}
