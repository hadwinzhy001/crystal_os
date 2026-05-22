function redactHeaders(headers = {}) {
  const next = { ...headers }
  for (const key of Object.keys(next)) {
    if (key.toLowerCase() === 'authorization') {
      next[key] = '[REDACTED]'
    }
  }
  return next
}

async function readResponseBody(response) {
  if (!response) return null
  try {
    const text = await response.clone().text()
    if (!text) return null
    try {
      return JSON.parse(text)
    } catch {
      return text
    }
  } catch {
    return null
  }
}

export async function logApiError({ module, action, request, response, responseOutput, error }) {
  const payload = {
    module,
    action,
    request: {
      url: request?.url,
      method: request?.method || 'GET',
      headers: redactHeaders(request?.headers),
      input: request?.input,
    },
    response: {
      status: response?.status,
      statusText: response?.statusText,
      output: responseOutput !== undefined ? responseOutput : await readResponseBody(response),
    },
    error: {
      name: error?.name,
      message: error?.message,
    },
    at: new Date().toISOString(),
  }

  // 使用直接错误输出，避免 collapsed group 被忽略。
  console.error(`[API_ERROR] ${module}.${action}`, payload)
}
