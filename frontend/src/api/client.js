import axios from 'axios'

const configuredApiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
export const API_BASE_URL = (/^https?:\/\//i.test(configuredApiUrl)
  ? configuredApiUrl
  : `${globalThis.location?.protocol || 'https:'}//${configuredApiUrl}`).replace(/\/$/, '')

export const WS_BASE_URL = API_BASE_URL.replace(/^http/i, 'ws')

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
})

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('fable_auth_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export function resolveImageUrl(url) {
  if (!url) return 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=80'
  if (/^https?:\/\//i.test(url) || url.startsWith('data:')) return url
  return `${API_BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`
}

export function extractErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  const detail = err?.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail) && detail.length > 0) return detail[0]?.msg || fallback
  if (err?.message === 'Network Error') return 'Cannot reach the cafe server. Please make sure the backend is running.'
  return fallback
}
