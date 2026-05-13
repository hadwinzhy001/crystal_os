import { useState } from 'react'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/dashboard/DashboardPage'

export default function App() {
  // TODO: Move auth state into a session API flow when token refresh/logout exists.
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
