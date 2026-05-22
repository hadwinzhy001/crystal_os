import { logApiError } from '../../shared/api/apiDebug'

const API_BASE = import.meta.env.VITE_API_BASE || ''

export class CodexRequestError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'CodexRequestError'
    this.status = status
  }
}

async function requestCodex(path, { token, method = 'GET', body } = {}) {
  if (!token) {
    throw new CodexRequestError('TOKEN_MISSING', 401)
  }

  const url = `${API_BASE}/api${path}`
  const headers = {
    Authorization: `Bearer ${token}`,
    ...(body ? { 'Content-Type': 'application/json' } : {}),
  }

  const response = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    const error = new CodexRequestError(data.detail || 'CODEX_REQUEST_FAILED', response.status)
    await logApiError({
      module: 'codex',
      action: path,
      request: { url, method, headers, input: body },
      response,
      responseOutput: data,
      error,
    })
    throw error
  }

  return data
}

export function getCodexStatus(token) {
  return listCodexSessions(token)
}

export function listCodexSessions(token, filters = {}) {
  const params = new URLSearchParams()
  if (filters.space_id) params.set('space_id', filters.space_id)
  if (filters.agent_id) params.set('agent_id', filters.agent_id)
  const query = params.toString()
  return requestCodex(`/codex/sessions${query ? `?${query}` : ''}`, { token })
}

export function createCodexSession(token, payload) {
  return requestCodex('/codex/sessions', { token, method: 'POST', body: payload })
}

export function endCodexSession(token, sessionId) {
  return requestCodex(`/codex/sessions/${sessionId}`, { token, method: 'DELETE' })
}

export function chatCodex(token, sessionId, payload) {
  return requestCodex(`/codex/sessions/${sessionId}/messages`, { token, method: 'POST', body: payload })
}

export async function streamChatCodex(token, sessionId, payload, handlers = {}) {
  if (!token) {
    throw new CodexRequestError('TOKEN_MISSING', 401)
  }

  const path = `/codex/sessions/${sessionId}/messages/stream`
  const url = `${API_BASE}/api${path}`
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  }
  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
    signal: handlers.signal,
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    const error = new CodexRequestError(data.detail || 'CODEX_REQUEST_FAILED', response.status)
    await logApiError({
      module: 'codex',
      action: path,
      request: { url, method: 'POST', headers, input: payload },
      response,
      responseOutput: data,
      error,
    })
    throw error
  }

  if (!response.body) return

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  const logContext = {
    path,
    url,
    headers,
    payload,
    response,
  }

  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      buffer = await flushSseBuffer(buffer, handlers, logContext)
    }

    buffer += decoder.decode()
    await flushSseBuffer(`${buffer}\n\n`, handlers, logContext)
  } catch (error) {
    await logApiError({
      module: 'codex',
      action: path,
      request: { url, method: 'POST', headers, input: payload },
      response,
      responseOutput: { stream_error: error?.message || 'CODEX_STREAM_READ_FAILED' },
      error,
    })
    throw error
  }
}

export function runCodexCommand(token, sessionId, payload) {
  return requestCodex(`/codex/sessions/${sessionId}/commands`, { token, method: 'POST', body: payload })
}

async function flushSseBuffer(buffer, handlers, logContext) {
  const parts = buffer.split(/\n\n/)
  const rest = parts.pop() || ''

  for (const part of parts) {
    const event = parseSseEvent(part)
    if (!event) continue
    handlers.onEvent?.(event)
    if (event.event === 'notification') handlers.onNotification?.(event.data)
    if (event.event === 'duration') handlers.onDuration?.(event.data)
    if (event.event === 'error') {
      const error = new CodexRequestError(event.data?.message || 'CODEX_STREAM_ERROR', logContext?.response?.status)
      await logApiError({
        module: 'codex',
        action: logContext?.path,
        request: {
          url: logContext?.url,
          method: 'POST',
          headers: logContext?.headers,
          input: logContext?.payload,
        },
        response: logContext?.response,
        responseOutput: event.data,
        error,
      })
      handlers.onError?.(event.data)
    }
  }

  return rest
}

function parseSseEvent(raw) {
  let event = 'message'
  const dataLines = []

  for (const line of raw.split(/\n/)) {
    if (line.startsWith('event:')) event = line.slice(6).trim()
    if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart())
  }

  if (!dataLines.length) return null

  const text = dataLines.join('\n')
  let data = text
  try {
    data = JSON.parse(text)
  } catch {
    data = text
  }

  return { event, data }
}
