import { useEffect, useState } from 'react'
import DashboardShell from '../../features/dashboard/DashboardShell'

export default function DashboardPage({ onLogout }) {
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 650)
    return () => window.clearTimeout(timer)
  }, [])

  return <DashboardShell loading={loading} onLogout={onLogout} />
}
