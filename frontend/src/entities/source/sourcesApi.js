const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8000'

export class SourceRequestError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'SourceRequestError'
    this.status = status
  }
}

export async function uploadSource(token, file) {
  const formData = new FormData()
  formData.append('file', file)

  const response = await fetch(`${API_BASE}/sources/upload`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  })

  if (!response.ok) {
    throw new SourceRequestError('SOURCE_UPLOAD_FAILED', response.status)
  }

  return response.json()
}

export async function listSources(token) {
  const response = await fetch(`${API_BASE}/sources`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    throw new SourceRequestError('SOURCE_LIST_FAILED', response.status)
  }

  const data = await response.json()
  return data.sources
}
