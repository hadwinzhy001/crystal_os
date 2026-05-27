import { Suspense, lazy, useState } from 'react'
import { Navigate, Route, BrowserRouter as Router, Routes, useLocation, useNavigate } from 'react-router-dom'
import { AppSkeletonBlock } from './shared/ui/AppSkeleton'

const DashboardPage = lazy(() => import('./pages/dashboard/DashboardPage'))
const ErrorPage = lazy(() => import('./pages/ErrorPage'))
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

function DashboardRoute({ onLogout, token }) {
  return (
    <ProtectedRoute token={token}>
      <DashboardPage token={token} onLogout={onLogout} />
    </ProtectedRoute>
  )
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
          <Route path="/400" element={<ErrorPage status="400" />} />
          <Route path="/404" element={<ErrorPage status="404" />} />
          <Route path="/500" element={<ErrorPage status="500" />} />
          <Route path="/" element={<DashboardRoute token={token} onLogout={logout} />} />
          <Route path="/dashboard/*" element={<DashboardRoute token={token} onLogout={logout} />} />
          <Route path="/workbench" element={<DashboardRoute token={token} onLogout={logout} />} />
          <Route path="/sources" element={<DashboardRoute token={token} onLogout={logout} />} />
          <Route path="/tasks" element={<DashboardRoute token={token} onLogout={logout} />} />
          <Route path="/context" element={<DashboardRoute token={token} onLogout={logout} />} />
          <Route path="/team" element={<DashboardRoute token={token} onLogout={logout} />} />
          <Route path="/role" element={<DashboardRoute token={token} onLogout={logout} />} />
          <Route path="/skill" element={<DashboardRoute token={token} onLogout={logout} />} />
          <Route path="/spaces/:spaceId" element={<DashboardRoute token={token} onLogout={logout} />} />
          <Route path="*" element={<ErrorPage status="404" />} />
        </Routes>
      </Suspense>
    </Router>
  )
}
