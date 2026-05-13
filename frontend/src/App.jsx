import { useState } from 'react'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/dashboard/DashboardPage'

export default function App() {
  // TODO: 后续有 token 刷新/退出接口后，将认证状态迁移到会话 API 流程。
  const [token, setToken] = useState(localStorage.getItem('token') || '')

  function logout() {
    localStorage.removeItem('token')
    setToken('')
  }

  if (!token) {
    return <LoginPage onAuthenticated={setToken} />
  }

  return <DashboardPage onLogout={logout} />
}
