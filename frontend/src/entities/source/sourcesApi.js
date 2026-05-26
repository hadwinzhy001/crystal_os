const API_BASE = import.meta.env.VITE_API_BASE || ''
import { logApiError } from '../../shared/api/apiDebug'

export class SourceRequestError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'SourceRequestError'
    this.status = status
  }
}

export async function uploadSource(token, file, options = {}) {
  const initUrl = `${API_BASE}/api/app/common/file-manager/upload/init`
  const initMethod = 'POST'
  const initHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  }
  const initInput = {
    filename: file.name,
    size: file.size,
    mime_type: file.type || 'application/octet-stream',
  }

  const initResponse = await fetch(initUrl, {
    method: 'POST',
    headers: initHeaders,
    body: JSON.stringify(initInput),
  })

  if (!initResponse.ok) {
    const error = new SourceRequestError('SOURCE_UPLOAD_INIT_FAILED', initResponse.status)
    await logApiError({ module: 'source', action: 'uploadInit', request: { url: initUrl, method: initMethod, headers: initHeaders, input: initInput }, response: initResponse, error })
    throw error
  }

  const initData = await initResponse.json()
  const ossForm = new FormData()
  Object.entries(initData.fields || {}).forEach(([key, value]) => {
    ossForm.append(key, value)
  })
  ossForm.append('file', file)

  const ossResponse = await fetch(initData.url, {
    method: initData.method || 'POST',
    body: ossForm,
  })

  if (!ossResponse.ok) {
    const error = new SourceRequestError('SOURCE_UPLOAD_OSS_FAILED', ossResponse.status)
    await logApiError({ module: 'source', action: 'uploadOss', request: { url: initData.url, method: initData.method || 'POST', headers: {}, input: { object_key: initData.object_key, filename: file.name, size: file.size } }, response: ossResponse, error })
    throw error
  }

  const completeUrl = `${API_BASE}/api/app/common/file-manager/upload/complete`
  const completeMethod = 'POST'
  const completeHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  }
  const completeInput = {
    object_key: initData.object_key,
    filename: file.name,
    size: file.size,
    mime_type: file.type || 'application/octet-stream',
    etag: ossResponse.headers.get('etag'),
  }

  const response = await fetch(completeUrl, {
    method: 'POST',
    headers: completeHeaders,
    body: JSON.stringify(completeInput),
  })

  if (!response.ok) {
    const error = new SourceRequestError('SOURCE_UPLOAD_FAILED', response.status)
    await logApiError({ module: 'source', action: 'uploadComplete', request: { url: completeUrl, method: completeMethod, headers: completeHeaders, input: completeInput }, response, error })
    throw error
  }

  const fileRecord = await response.json()
  const sourceUrl = `${API_BASE}/api/app/sources`
  const sourceMethod = 'POST'
  const sourceHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  }
  const sourceInput = {
    file_id: fileRecord.id,
    space_id: options.spaceId || undefined,
    analysis_requirement: options.analysisRequirement || undefined,
  }
  const sourceResponse = await fetch(sourceUrl, {
    method: sourceMethod,
    headers: sourceHeaders,
    body: JSON.stringify(sourceInput),
  })

  if (!sourceResponse.ok) {
    const error = new SourceRequestError('SOURCE_CREATE_FAILED', sourceResponse.status)
    await logApiError({ module: 'source', action: 'createSource', request: { url: sourceUrl, method: sourceMethod, headers: sourceHeaders, input: sourceInput }, response: sourceResponse, error })
    throw error
  }

  return sourceResponse.json()
}

export async function listSources(token) {
  const url = `${API_BASE}/api/app/sources`
  const method = 'GET'
  const headers = { Authorization: `Bearer ${token}` }
  const response = await fetch(url, {
    headers,
  })

  if (!response.ok) {
    const error = new SourceRequestError('SOURCE_LIST_FAILED', response.status)
    await logApiError({ module: 'source', action: 'listSources', request: { url, method, headers, input: null }, response, error })
    throw error
  }

  const data = await response.json()
  return data.files || data.sources || []
}

export async function getSourceDownloadUrl(token, sourceId) {
  const url = `${API_BASE}/api/app/sources/${encodeURIComponent(sourceId)}/download-url`
  const method = 'GET'
  const headers = { Authorization: `Bearer ${token}` }
  const response = await fetch(url, {
    headers,
  })

  if (!response.ok) {
    const error = new SourceRequestError('SOURCE_DOWNLOAD_URL_FAILED', response.status)
    await logApiError({ module: 'source', action: 'downloadUrl', request: { url, method, headers, input: { sourceId } }, response, error })
    throw error
  }

  return response.json()
}

export async function deleteSource(token, sourceId) {
  const url = `${API_BASE}/api/app/sources/${encodeURIComponent(sourceId)}`
  const method = 'DELETE'
  const headers = { Authorization: `Bearer ${token}` }
  const response = await fetch(url, {
    method,
    headers,
  })

  if (!response.ok) {
    const error = new SourceRequestError('SOURCE_DELETE_FAILED', response.status)
    await logApiError({ module: 'source', action: 'deleteSource', request: { url, method, headers, input: { sourceId } }, response, error })
    throw error
  }

  return response.json()
}
