import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles.css'

createRoot(document.getElementById('root')).render(<App />)

// تحديث الواجهة عن بعد (على المنصة الأصلية فقط، وبدون أثر في المتصفح)
import { initOta } from './ota'
initOta()
