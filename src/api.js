// الاتصال بـ Worker API (tawreed-api). D1 هو المصدر على السيرفر، والجهاز بيقرأ من IndexedDB.
const DEFAULT_BASE = 'https://tawreed-api.bodda7449.workers.dev'
export const APP_KEY = '9c1e7a4b2d8f6035a7c2e9b4d1f80735'
export const WORKSPACE = 'main'

export function base() {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('api') : ''
  const env = import.meta.env && import.meta.env.VITE_API_URL
  return (q || env || DEFAULT_BASE).replace(/\/+$/, '')
}

export const syncUrl = () => base() + '/api/sync/' + WORKSPACE
export const healthUrl = () => base() + '/api/health'
