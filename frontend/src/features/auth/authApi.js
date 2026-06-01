const API_BASE = import.meta.env.VITE_API_BASE || ''
import { logApiError } from '../../shared/api/apiDebug'

export async function login({ username, password }) {
  // 后端认证接口当前接收表单编码参数，而不是 JSON 请求体。
  const body = new URLSearchParams()
  body.append('username', username)
  body.append('password', password)

  const url = `${API_BASE}/api/auth/login`
  const method = 'POST'
  const headers = { 'Content-Type': 'application/x-www-form-urlencoded' }
  const input = { username, password: '***' }

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body,
  })

  if (!response.ok) {
    const error = new Error('INVALID_CREDENTIALS')
    await logApiError({ module: 'auth', action: 'login', request: { url, method, headers, input }, response, error })
    throw error
  }

  return response.json()
}

export async function register({ username, password }) {
  const url = `${API_BASE}/api/auth/register`
  const method = 'POST'
  const headers = { 'Content-Type': 'application/json' }
  const input = { username, password: '***' }

  const response = await fetch(url, {
    method,
    headers,
    body: JSON.stringify({ username, password }),
  })

  if (!response.ok) {
    const error = new Error(response.status === 409 ? 'USERNAME_EXISTS' : 'REGISTER_FAILED')
    await logApiError({ module: 'auth', action: 'register', request: { url, method, headers, input }, response, error })
    throw error
  }

  return response.json()
}
