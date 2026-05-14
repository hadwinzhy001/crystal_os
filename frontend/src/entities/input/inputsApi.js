const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8000'

export class InputRequestError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'InputRequestError'
    this.status = status
  }
}

export async function uploadInput(token, file) {
  const formData = new FormData()
  formData.append('file', file)

  const response = await fetch(`${API_BASE}/inputs/upload`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  })

  if (!response.ok) {
    throw new InputRequestError('INPUT_UPLOAD_FAILED', response.status)
  }

  return response.json()
}

export async function listInputs(token) {
  const response = await fetch(`${API_BASE}/inputs`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    throw new InputRequestError('INPUT_LIST_FAILED', response.status)
  }

  const data = await response.json()
  return data.inputs
}
