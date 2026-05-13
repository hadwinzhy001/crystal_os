const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8000'

export async function login({ username, password }) {
  // The backend auth endpoint expects form encoding rather than a JSON payload.
  const body = new URLSearchParams()
  body.append('username', username)
  body.append('password', password)

  const response = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })

  if (!response.ok) {
    throw new Error('INVALID_CREDENTIALS')
  }

  return response.json()
}
