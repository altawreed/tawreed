import React, { useEffect, useState } from 'react'
import TopBar from './components/TopBar.jsx'
import Nav from './components/Nav.jsx'
import Dashboard from './screens/Dashboard.jsx'
import Products from './screens/Products.jsx'
import Parties from './screens/Parties.jsx'
import Invoices from './screens/Invoices.jsx'
import Payments from './screens/Payments.jsx'
import Expenses from './screens/Expenses.jsx'
import Cash from './screens/Cash.jsx'
import { bootstrap, startAutoSync, subscribe as subSync, state, refreshConflicts } from './sync.js'

export default function App() {
  const [page, setPage] = useState('dashboard')
  const [sync, setSync] = useState({ ...state })

  useEffect(() => subSync(setSync), [])
  useEffect(() => {
    startAutoSync()
    bootstrap().catch(() => {})
    refreshConflicts().catch(() => {})
  }, [])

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
        <Cash hidden={page !== 'cash'} />
      </main>
    </div>
  )
}
