const API_BASE = import.meta.env.VITE_API_BASE || ''
import { logApiError } from '../../shared/api/apiDebug'

export class SpaceRequestError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'SpaceRequestError'
    this.status = status
  }
}

async function requestSpaces(path, { token, method = 'GET', body } = {}) {
  const url = `${API_BASE}/api/app${path}`
  const headers = {
    Authorization: `Bearer ${token}`,
    ...(body ? { 'Content-Type': 'application/json' } : {}),
  }

  const response = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })

  if (!response.ok) {
    const error = new SpaceRequestError('SPACE_REQUEST_FAILED', response.status)
    await logApiError({ module: 'space', action: 'requestSpaces', request: { url, method, headers, input: body }, response, error })
    throw error
  }

  if (response.status === 204) {
    return null
  }

  return response.json()
}

export async function listSpaces(token) {
  const data = await requestSpaces('/spaces', { token })
  return data.spaces
}

export async function createSpace(token, {
  name,
  description = '',
  icon = 'folder',
  codex_cwd = '',
  codex_sandbox = 'workspace_write',
  codex_approval_mode = 'deny_all',
  codex_memory_enabled = true,
}) {
  return requestSpaces('/spaces', {
    token,
    method: 'POST',
    body: { name, description, icon, codex_cwd, codex_sandbox, codex_approval_mode, codex_memory_enabled },
  })
}

export async function renameSpace(token, spaceId, { name }) {
  return requestSpaces(`/spaces/${spaceId}`, {
    token,
    method: 'PATCH',
    body: { name },
  })
}

export async function deleteSpace(token, spaceId) {
  return requestSpaces(`/spaces/${spaceId}`, {
    token,
    method: 'DELETE',
  })
}
