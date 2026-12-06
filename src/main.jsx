import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles.css'

createRoot(document.getElementById('root')).render(<App />)

// تحديث الواجهة عن بعد (على المنصة الأصلية فقط، وبدون أثر في المتصفح)
import { initOta } from './ota'
initOta()

// قوقعة التطبيق على الويب فقط: بتخلي التطبيق يفتح من غير نت ويقرأ من IndexedDB.
// جوه غلاف أندرويد بنقفلها (ونشيل أي تسجيل قديم) عشان ما تتعارضش مع تحديث OTA
// اللي بيقدّم الباندل من ملفات محلية.
const native = (() => {
  try {
    return !!window.Capacitor?.isNativePlatform?.()
  } catch {
    return false
  }
})()

if ('serviceWorker' in navigator) {
  if (native) {
    navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {})
  } else {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    })
  }
}
