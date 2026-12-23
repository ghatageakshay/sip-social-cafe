export function formatINR(value) {
  const num = Number(value || 0)
  return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: num % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`
}

export function formatTime(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
}

export function formatDateTime(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatElapsed(iso, nowMs = Date.now()) {
  if (!iso) return '0m'
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 1000))
  const mins = Math.floor(diffSec / 60)
  const secs = diffSec % 60
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60)
    return `${hrs}h ${mins % 60}m`
  }
  return `${mins}m ${String(secs).padStart(2, '0')}s`
}

export function formatCustomization(customization) {
  if (!customization || typeof customization !== 'object') return ''
  const parts = []
  for (const [key, val] of Object.entries(customization)) {
    if (Array.isArray(val) && val.length > 0) parts.push(`${key}: ${val.join(', ')}`)
    else if (val) parts.push(`${val}`)
  }
  return parts.join(' · ')
}

export function statusLabel(status) {
  const map = {
    PLACED: 'Placed',
    ACCEPTED: 'Accepted',
    PREPARING: 'Preparing',
    READY: 'Ready',
    SERVED: 'Served',
    COMPLETED: 'Completed',
    REJECTED: 'Rejected',
    CANCELLED: 'Cancelled',
    UNPAID: 'Unpaid',
    PAID: 'Paid',
  }
  return map[status] || status
}
