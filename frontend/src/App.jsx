import { Suspense, lazy, useState } from 'react'
import { Navigate, Route, BrowserRouter as Router, Routes, useLocation, useNavigate } from 'react-router-dom'
import { AppSkeletonBlock } from './shared/ui/AppSkeleton'

const DashboardPage = lazy(() => import('./pages/dashboard/DashboardPage'))
const LoginPage = lazy(() => import('./pages/LoginPage'))
const TestPage = lazy(() => import('./pages/TestPage'))

function RouteFallback() {
  return <AppSkeletonBlock className="m-6" rows={4} />
}

function LoginRoute({ onAuthenticated, token }) {
  const navigate = useNavigate()

  if (token) {
    return <Navigate replace to="/" />
  }

  function handleAuthenticated(nextToken) {
    onAuthenticated(nextToken)
    navigate('/', { replace: true })
  }

  return <LoginPage onAuthenticated={handleAuthenticated} />
}

function ProtectedRoute({ children, token }) {
  const location = useLocation()

  if (!token) {
    return <Navigate replace to="/login" state={{ from: location }} />
  }

  return children
}

export default function App() {
  // TODO: 后续有 token 刷新/退出接口后，将认证状态迁移到会话 API 流程。
  const [token, setToken] = useState(localStorage.getItem('token') || '')

  function logout() {
    localStorage.removeItem('token')
    setToken('')
  }

  return (
    <Router>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/login" element={<LoginRoute token={token} onAuthenticated={setToken} />} />
          <Route path="/test" element={<TestPage />} />
          <Route
            path="/*"
            element={(
              <ProtectedRoute token={token}>
                <DashboardPage token={token} onLogout={logout} />
              </ProtectedRoute>
            )}
          />
        </Routes>
      </Suspense>
    </Router>
  )
}
