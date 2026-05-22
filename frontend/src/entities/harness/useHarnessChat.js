import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { notifications } from '@mantine/notifications'
import { HarnessRequestError, chatHarness, createHarnessSession, listHarnessSessions, streamHarnessChat } from './harnessApi'

export const DEFAULT_HARNESS_AGENT_ID = 'harness'
export const DEFAULT_HARNESS_APPROVAL_MODE = 'deny_all'
export const DEFAULT_HARNESS_SPACE_ID = 'demo-space'

export function createHarnessMessageId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export function getHarnessErrorMessage(error) {
  if (error?.status === 401 || error?.message === 'TOKEN_MISSING') return 'Login expired. Please sign in again.'
  return error?.message || 'Harness request failed'
}

export function formatHarnessDuration(value) {
  if (value === null || value === undefined) return 'streaming'
  if (value < 1000) return `${value}ms`
  return `${(value / 1000).toFixed(1)}s`
}

function formatHarnessItemAction(action, item) {
  if (!action) return ''

  if (action.type === 'search') {
    const queries = action.queries?.length ? action.queries : [action.query || item?.query].filter(Boolean)
    return queries.map((query) => `- ${query}`).join('\n')
  }

  if (action.type === 'openPage') return action.url || item?.query || ''
  if (action.type && action.type !== 'other') return action.type
  return item?.query || ''
}

export function formatHarnessStreamItem(item, state = 'started') {
  const itemType = item?.type || 'item'
  const stateLabel = state === 'completed' ? 'completed' : 'started'

  if (itemType === 'webSearch') {
    const actionText = formatHarnessItemAction(item.action, item)
    const label = item.action?.type === 'openPage' ? 'Web page' : 'Web search'
    return `${label} ${stateLabel}${actionText ? `\n${actionText}` : ''}`
  }

  if (itemType === 'reasoning') {
    const summaries = (item.summary || []).map((summary) => summary?.text || summary).filter(Boolean)
    const content = (item.content || []).map((part) => part?.text || part).filter(Boolean)
    const text = [...summaries, ...content].join('\n')
    return `Reasoning ${stateLabel}${text ? `\n${text}` : ''}`
  }

  const actionText = formatHarnessItemAction(item?.action, item)
  return `${itemType} ${stateLabel}${actionText ? `\n${actionText}` : ''}`
}

function formatHarnessReply(data) {
  return data?.final_response || JSON.stringify(data ?? null, null, 2)
}

function imageDataUrlFromResult(result) {
  const value = String(result || '').trim()
  if (!value) return ''
  if (/^data:image\//i.test(value)) return value
  if (value.startsWith('iVBOR')) return `data:image/png;base64,${value}`
  if (value.startsWith('/9j/')) return `data:image/jpeg;base64,${value}`
  if (value.startsWith('UklGR')) return `data:image/webp;base64,${value}`
  return ''
}

function formatImageGenerationContent(item, state = 'started') {
  const dataUrl = imageDataUrlFromResult(item?.result)
  if (dataUrl) {
    return `图片已生成\n\n![Generated image](${dataUrl})`
  }

  const status = item?.status || (state === 'completed' ? 'completed' : 'in_progress')
  if (state === 'completed' && !dataUrl) {
    return `图片生成已结束，但没有收到可预览的图片数据。\n\n状态：${status}`
  }

  return `图片生成中\n\n已收到 imageGeneration 事件，生成过程可能需要 1-4 分钟。`
}

export function useHarnessChat({
  token,
  initialSpaceId = DEFAULT_HARNESS_SPACE_ID,
  initialAgentId = DEFAULT_HARNESS_AGENT_ID,
  initialApprovalMode = DEFAULT_HARNESS_APPROVAL_MODE,
  initialSkillNames = [],
  onAuthError,
} = {}) {
  const [messages, setMessages] = useState([])
  const [sessions, setSessions] = useState([])
  const [activeSessionId, setActiveSessionId] = useState('')
  const [spaceId, setSpaceId] = useState(initialSpaceId)
  const [agentId, setAgentId] = useState(initialAgentId)
  const [approvalMode, setApprovalMode] = useState(initialApprovalMode)
  const [skillNames, setSkillNames] = useState(initialSkillNames)
  const [responding, setResponding] = useState(false)
  const [status, setStatus] = useState(null)
  const onAuthErrorRef = useRef(onAuthError)

  useEffect(() => {
    onAuthErrorRef.current = onAuthError
  }, [onAuthError])

  const activeSession = useMemo(
    () => sessions.find((session) => session.id === activeSessionId) || null,
    [activeSessionId, sessions],
  )

  const updateMessage = useCallback((id, patchOrUpdater) => {
    setMessages((current) => current.map((message) => {
      if (message.id !== id) return message
      const patch = typeof patchOrUpdater === 'function' ? patchOrUpdater(message) : patchOrUpdater
      return { ...message, ...patch }
    }))
  }, [])

  const handleError = useCallback((error, title) => {
    const message = getHarnessErrorMessage(error)
    if (error?.status === 401 || error?.message === 'TOKEN_MISSING') {
      onAuthErrorRef.current?.(error)
    }
    notifications.show({ color: 'red', title, message })
    return message
  }, [])

  const refreshSessions = useCallback(async () => {
    if (!token) return []

    try {
      const data = await listHarnessSessions(token, { space_id: spaceId, agent_id: agentId })
      const nextSessions = data.sessions || data || []
      setStatus(data)
      setSessions(nextSessions)
      return nextSessions
    } catch (error) {
      handleError(error, 'Harness sessions failed')
      throw error
    }
  }, [agentId, handleError, spaceId, token])

  useEffect(() => {
    let ignore = false

    async function loadSessions() {
      if (!token) return
      try {
        const nextSessions = await refreshSessions()
        if (!ignore) {
          setSessions(nextSessions)
        }
      } catch {
        // refreshSessions already renders the user-facing notification.
      }
    }

    loadSessions()
    return () => {
      ignore = true
    }
  }, [refreshSessions, token])

  const resetChat = useCallback(() => {
    setActiveSessionId('')
    setMessages([])
  }, [])

  const selectSession = useCallback((sessionId) => {
    setActiveSessionId(sessionId || '')
    setMessages([])
  }, [])

  const selectSpace = useCallback((nextSpaceId) => {
    setSpaceId(nextSpaceId || DEFAULT_HARNESS_SPACE_ID)
    setActiveSessionId('')
    setMessages([])
  }, [])

  const ensureSession = useCallback(async (content) => {
    if (activeSessionId) return activeSessionId

    const session = await createHarnessSession(token, {
      space_id: spaceId,
      agent_id: agentId,
      title: content?.slice(0, 80) || null,
    })

    setActiveSessionId(session.id)
    setSessions((current) => current.some((item) => item.id === session.id) ? current : [session, ...current])
    return session.id
  }, [activeSessionId, agentId, spaceId, token])

  const sendPlainMessage = useCallback(async (sessionId, content) => {
    const data = await chatHarness(token, sessionId, {
      message: content,
      skill_names: skillNames,
      approval_mode: approvalMode,
    })
    setMessages((current) => [...current, {
      id: createHarnessMessageId('assistant'),
      role: 'assistant',
      content: formatHarnessReply(data),
      meta: data?.duration_ms ? formatHarnessDuration(data.duration_ms) : '',
    }])
  }, [approvalMode, skillNames, token])

  const sendStreamingMessage = useCallback(async (sessionId, content) => {
    const streamItems = new Map()
    let turnId = ''
    let streamError = ''
    let imageProgressEntry = null
    let imageProgressTimer = null

    const updateMeta = (elapsedMs) => (elapsedMs === null || elapsedMs === undefined ? '' : formatHarnessDuration(elapsedMs))
    const updateRunningMeta = (entry) => {
      if (!entry?.startedAtMs) return
      updateMessage(entry.id, { meta: formatHarnessDuration(Date.now() - entry.startedAtMs) })
    }

    const startImageProgress = (itemId) => {
      if (imageProgressEntry) {
        if (itemId) {
          streamItems.set(itemId, imageProgressEntry)
        }
        return imageProgressEntry
      }

      const entry = {
        id: createHarnessMessageId('harness-imagegen'),
        phase: 'imageGeneration',
        content: formatImageGenerationContent(null, 'started'),
        elapsedMs: null,
        startedAtMs: Date.now(),
        turnId,
      }
      imageProgressEntry = entry
      if (itemId) streamItems.set(itemId, entry)
      setMessages((current) => [...current, {
        id: entry.id,
        role: 'event',
        content: entry.content,
        meta: 'streaming',
        turnId: entry.turnId,
      }])
      imageProgressTimer = window.setInterval(() => updateRunningMeta(entry), 1000)
      return entry
    }

    const ensureStreamItem = (itemId, phase, role = 'assistant') => {
      const key = itemId || 'fallback'
      const existing = streamItems.get(key)
      if (existing) {
        if (phase) existing.phase = phase
        if (turnId) existing.turnId = turnId
        return existing
      }

      const entry = {
        id: createHarnessMessageId(`harness-${key}`),
        phase: phase || 'agentMessage',
        content: '',
        elapsedMs: null,
        startedAtMs: null,
        turnId,
      }
      streamItems.set(key, entry)
      setMessages((current) => [...current, {
        id: entry.id,
        role,
        content: '',
        meta: updateMeta(entry.elapsedMs),
        turnId: entry.turnId,
      }])
      return entry
    }

    const updateStreamItem = (entry, contentText, completedAtMs) => {
      entry.content = contentText || entry.content
      entry.elapsedMs = entry.startedAtMs && completedAtMs ? Math.max(0, completedAtMs - entry.startedAtMs) : entry.elapsedMs
      entry.turnId = entry.turnId || turnId
      updateMessage(entry.id, {
        content: entry.content || '...',
        meta: updateMeta(entry.elapsedMs),
        turnId: entry.turnId,
      })
    }

    try {
      await streamHarnessChat(token, sessionId, {
        message: content,
        skill_names: skillNames,
        approval_mode: approvalMode,
      }, {
        onNotification: (notification) => {
          const method = notification?.method
          const payload = notification?.payload || {}

          if (method === 'turn/started') {
            turnId = payload.turn?.id || turnId
            return
          }

          if (payload.turn_id) {
            turnId = payload.turn_id
          }

          // Agent messages are the visible answer; tool/reasoning items become compact progress rows.
          if (method === 'item/started' && payload.item?.type === 'agentMessage') {
            const entry = ensureStreamItem(payload.item.id, payload.item.phase || 'agentMessage')
            entry.startedAtMs = payload.started_at_ms ?? entry.startedAtMs
            updateMessage(entry.id, { meta: updateMeta(entry.elapsedMs), turnId: entry.turnId || turnId })
            return
          }

          if (method.startsWith('item/') && payload.item?.type === 'userMessage') {
            return
          }

          if (method === 'item/started' && payload.item?.type === 'imageGeneration') {
            const entry = startImageProgress(payload.item.id)
            entry.startedAtMs = payload.started_at_ms ?? entry.startedAtMs
            entry.turnId = entry.turnId || turnId
            updateMessage(entry.id, {
              content: formatImageGenerationContent(payload.item, 'started'),
              meta: updateMeta(entry.startedAtMs ? Date.now() - entry.startedAtMs : null) || 'streaming',
              turnId: entry.turnId,
            })
            return
          }

          if (method === 'item/completed' && payload.item?.type === 'imageGeneration') {
            const entry = startImageProgress(payload.item.id)
            entry.elapsedMs = entry.startedAtMs && payload.completed_at_ms ? Math.max(0, payload.completed_at_ms - entry.startedAtMs) : entry.elapsedMs
            entry.turnId = entry.turnId || turnId
            if (imageProgressTimer) {
              window.clearInterval(imageProgressTimer)
              imageProgressTimer = null
            }
            updateMessage(entry.id, {
              content: formatImageGenerationContent(payload.item, 'completed'),
              meta: updateMeta(entry.elapsedMs),
              turnId: entry.turnId,
            })
            return
          }

          if (method === 'item/started' && payload.item) {
            const entry = ensureStreamItem(payload.item.id, payload.item.type || 'item', 'event')
            entry.startedAtMs = payload.started_at_ms ?? entry.startedAtMs
            updateStreamItem(entry, formatHarnessStreamItem(payload.item, 'started'))
            return
          }

          if (method === 'item/agentMessage/delta') {
            const entry = ensureStreamItem(payload.item_id)
            entry.content += payload.delta || ''
            updateStreamItem(entry, entry.content)
            return
          }

          if (method === 'item/completed' && payload.item?.type === 'agentMessage') {
            const entry = ensureStreamItem(payload.item.id, payload.item.phase || 'agentMessage')
            updateStreamItem(entry, payload.item.text || entry.content, payload.completed_at_ms)
            return
          }

          if (method === 'item/completed' && payload.item) {
            const entry = ensureStreamItem(payload.item.id, payload.item.type || 'item', 'event')
            updateStreamItem(entry, formatHarnessStreamItem(payload.item, 'completed'), payload.completed_at_ms)
          }
        },
        onError: (data) => {
          streamError = data?.message || 'Harness stream failed'
        },
      })
    } finally {
      if (imageProgressTimer) {
        window.clearInterval(imageProgressTimer)
        imageProgressTimer = null
      }
    }
    if (streamError) throw new HarnessRequestError(streamError)
  }, [approvalMode, skillNames, token, updateMessage])

  const sendMessage = useCallback(async (content, { mode = 'stream' } = {}) => {
    const trimmed = content?.trim()
    if (!trimmed || responding) return

    setResponding(true)
    setMessages((current) => [...current, { id: createHarnessMessageId('user'), role: 'user', content: trimmed }])

    try {
      const sessionId = await ensureSession(trimmed)
      if (mode === 'plain') {
        await sendPlainMessage(sessionId, trimmed)
      } else {
        await sendStreamingMessage(sessionId, trimmed)
      }
      await refreshSessions()
    } catch (error) {
      const message = handleError(error, 'Harness chat failed')
      setMessages((current) => [...current, { id: createHarnessMessageId('error'), role: 'error', content: message }])
    } finally {
      setResponding(false)
    }
  }, [ensureSession, handleError, refreshSessions, responding, sendPlainMessage, sendStreamingMessage])

  return {
    activeSession,
    activeSessionId,
    agentId,
    approvalMode,
    messages,
    refreshSessions,
    resetChat,
    responding,
    selectSession,
    selectSpace,
    sendMessage,
    sessions,
    setAgentId,
    setApprovalMode,
    setMessages,
    setSkillNames,
    skillNames,
    spaceId,
    status,
  }
}
