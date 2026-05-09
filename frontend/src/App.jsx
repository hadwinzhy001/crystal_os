import { useState } from 'react'
import LoadingButton from './components/LoadingButton'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8000'

export default function App() {
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('1234abcd')
  const [token, setToken] = useState(localStorage.getItem('token') || '')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleLogin(e) {
    e.preventDefault()
    setError('')
    setLoading(true)

    const startAt = Date.now()

    try {
      const body = new URLSearchParams()
      body.append('username', username)
      body.append('password', password)

      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body
      })

      if (!res.ok) {
        setError('用户名或密码错误')
        return
      }

      const data = await res.json()
      localStorage.setItem('token', data.access_token)
      setToken(data.access_token)
    } catch {
      setError('网络异常，请稍后再试')
    } finally {
      const elapsed = Date.now() - startAt
      const remaining = Math.max(0, 500 - elapsed)
      if (remaining > 0) {
        await new Promise((resolve) => setTimeout(resolve, remaining))
      }
      setLoading(false)
    }
  }

  function logout() {
    localStorage.removeItem('token')
    setToken('')
  }

  if (token) {
    return (
      <div className="page">
        <section className="card success">
          <h1>Hello World</h1>
          <p>欢迎进入 Crystal OS MVP。</p>
          <button className="secondary" onClick={logout}>退出登录</button>
        </section>
      </div>
    )
  }

  return (
    <div className="page">
      <section className="card">
        <h1 className="title">欢迎登录</h1>
        <p className="subtitle">使用管理员账号进入系统</p>

        <form onSubmit={handleLogin}>
          <div className="field">
            <label className="label" htmlFor="username">用户名</label>
            <input
              id="username"
              className="input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              disabled={loading}
            />
          </div>

          <div className="field">
            <label className="label" htmlFor="password">密码</label>
            <input
              id="password"
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              disabled={loading}
            />
          </div>

          {error ? <div className="error">{error}</div> : null}

          <LoadingButton type="submit" loading={loading} loadingText="登录中...">
            登录
          </LoadingButton>
        </form>
      </section>
    </div>
  )
}
