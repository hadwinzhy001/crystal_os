import { useEffect, useState } from 'react'
import DashboardShell from '../../widgets/dashboard/DashboardShell'

const DASHBOARD_LOADING_MS = 650

export default function DashboardPage({ token, onLogout }) {
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // TODO: 对应 tmp/prd/dashboard/06-implementation-plan.md 的“暂时使用 mock 数据”，接入真实数据后移除模拟加载。
    const timer = window.setTimeout(() => setLoading(false), DASHBOARD_LOADING_MS)
    return () => window.clearTimeout(timer)
  }, [])

  return <DashboardShell loading={loading} token={token} onLogout={onLogout} />
}
