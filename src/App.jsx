import React, { useEffect, useState } from 'react'
import TopBar from './components/TopBar.jsx'
import Nav from './components/Nav.jsx'
import Dashboard from './screens/Dashboard.jsx'
import Products from './screens/Products.jsx'
import Parties from './screens/Parties.jsx'
import Invoices from './screens/Invoices.jsx'
import Payments from './screens/Payments.jsx'
import Expenses from './screens/Expenses.jsx'
import Profit from './screens/Profit.jsx'
import Cash from './screens/Cash.jsx'
import { bootstrap, startAutoSync, subscribe as subSync, state, refreshConflicts } from './sync.js'
import { liveCount } from './store.js'

export default function App() {
  const [page, setPage] = useState('dashboard')
  const [sync, setSync] = useState({ ...state })
  // loading = بنسحب أول مرة | error = مقدرناش نجيب حاجة ومفيش بيانات محلية | ready
  const [phase, setPhase] = useState('loading')
  const [tries, setTries] = useState(0)

  useEffect(() => subSync(setSync), [])
  useEffect(() => {
    startAutoSync()
    refreshConflicts().catch(() => {})
  }, [])

  useEffect(() => {
    let alive = true
    setPhase('loading')
    bootstrap()
      .then(() => {
        if (!alive) return
        const offline = typeof navigator !== 'undefined' && navigator.onLine === false
        const failed = offline || !!state.error
        // مفيش بيانات محلية + مفيش اتصال = حالة خطأ بزر إعادة محاولة
        setPhase(failed && liveCount() === 0 ? 'error' : 'ready')
      })
      .catch(() => {
        if (alive) setPhase(liveCount() === 0 ? 'error' : 'ready')
      })
    return () => {
      alive = false
    }
  }, [tries])

  // الشاشات كلها متركّبة زي الأصل، والمخفي بيتخفي بـhidden — فالنماذج مش بتفقد اللي اتكتب فيها
  return (
    <div className="app-screen">
      <TopBar sync={sync} />
      <Nav page={page} onPage={setPage} />
      <main className="main-content">
        <Dashboard hidden={page !== 'dashboard'} />
        <Products hidden={page !== 'products'} />
        <Parties hidden={page !== 'parties'} />
        <Invoices hidden={page !== 'invoices'} />
        <Payments hidden={page !== 'payments'} />
        <Expenses hidden={page !== 'expenses'} />
        <Profit hidden={page !== 'profit'} />
        <Cash hidden={page !== 'cash'} />
      </main>

      {phase !== 'ready' && (
        <div className="load-state">
          {phase === 'loading' ? (
            <>
              <div className="spinner" />
              <p className="load-title">جاري تحميل البيانات…</p>
              {sync.downloading ? <p className="load-sub">{sync.downloading} سجل</p> : null}
            </>
          ) : (
            <>
              <div className="load-icon">⚠️</div>
              <p className="load-title">مش قادر أجيب البيانات</p>
              <p className="load-sub">اتأكد من الإنترنت وجرب تاني</p>
              <button className="btn btn-primary" type="button" onClick={() => setTries((n) => n + 1)}>
                إعادة المحاولة
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
