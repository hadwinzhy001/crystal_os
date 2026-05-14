const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8000'

async function requestSpaces(path, { token, method = 'GET', body } = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })

  if (!response.ok) {
    throw new Error('SPACE_REQUEST_FAILED')
  }

  return response.json()
}

export async function listSpaces(token) {
  const data = await requestSpaces('/spaces', { token })
  return data.spaces
}

export async function createSpace(token, { name, description = '' }) {
  return requestSpaces('/spaces', {
    token,
    method: 'POST',
    body: { name, description },
  })
}
