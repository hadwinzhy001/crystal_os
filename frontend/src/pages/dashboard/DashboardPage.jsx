import { useEffect, useState } from 'react'
import DashboardShell from '../../features/dashboard/DashboardShell'

const DASHBOARD_LOADING_MS = 650

export default function DashboardPage({ onLogout }) {
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), DASHBOARD_LOADING_MS)
    return () => window.clearTimeout(timer)
  }, [])

  return <DashboardShell loading={loading} onLogout={onLogout} />
}
