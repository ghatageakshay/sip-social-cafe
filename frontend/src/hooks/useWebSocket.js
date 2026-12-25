import { useEffect, useRef, useState } from 'react'
import { WS_BASE_URL } from '../api/client'

export function useWebSocket(path, { enabled = true, onMessage } = {}) {
  const [connected, setConnected] = useState(false)
  const onMessageRef = useRef(onMessage)
  useEffect(() => {
    onMessageRef.current = onMessage
  }, [onMessage])

  useEffect(() => {
    if (!enabled || !path) return undefined
    let ws
    let timer
    let unmounted = false
    let attempt = 0

    const connect = () => {
      if (unmounted) return
      const separator = path.includes('?') ? '&' : '?'
      const token = path.startsWith('/ws/staff') || path.startsWith('/ws/kitchen') ? sessionStorage.getItem('fable_auth_token') : ''
      const url = `${WS_BASE_URL}${path}${token ? `${separator}token=${encodeURIComponent(token)}` : ''}`
      try {
        ws = new WebSocket(url)
      } catch {
        scheduleReconnect()
        return
      }

      ws.onopen = () => {
        attempt = 0
        if (!unmounted) setConnected(true)
      }

      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data)
          onMessageRef.current?.(parsed)
        } catch {
          // ignore non-JSON frames
        }
      }

      ws.onclose = () => {
        if (!unmounted) {
          setConnected(false)
          scheduleReconnect()
        }
      }

      ws.onerror = () => {
        ws?.close()
      }
    }

    const scheduleReconnect = () => {
      if (unmounted) return
      attempt = Math.min(attempt + 1, 5)
      const delay = Math.min(1000 * 2 ** attempt, 12000)
      timer = setTimeout(connect, delay)
    }

    connect()
    return () => {
      unmounted = true
      clearTimeout(timer)
      ws?.close()
    }
  }, [path, enabled])

  return { connected }
}
