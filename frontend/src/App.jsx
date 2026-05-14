import { useState } from 'react'
import LoginPage from './pages/LoginPage'
import TestPage from './pages/TestPage'
import DashboardPage from './pages/dashboard/DashboardPage'

export default function App() {
  // TODO: 后续有 token 刷新/退出接口后，将认证状态迁移到会话 API 流程。
  const [token, setToken] = useState(localStorage.getItem('token') || '')

  if (window.location.pathname === '/test') {
    return <TestPage />
  }

  function logout() {
    localStorage.removeItem('token')
    setToken('')
  }

  if (!token) {
    return <LoginPage onAuthenticated={setToken} />
  }

  return <DashboardPage token={token} onLogout={logout} />
}
