import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { notifications } from '@mantine/notifications'
import i18n from '../../i18n'
import { HarnessRequestError, workbenchHarness, createHarnessSession, endHarnessSession, getHarnessGoal, listHarnessMessages, listHarnessSessions, runHarnessCommand, streamHarnessWorkbench } from './harnessApi'

export const DEFAULT_HARNESS_AGENT_ID = 'harness'
export const DEFAULT_HARNESS_APPROVAL_MODE = 'deny_all'
export const DEFAULT_HARNESS_SPACE_ID = 'demo-space'

export function createHarnessMessageId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export function getHarnessErrorMessage(error) {
  if (error?.status === 401 || error?.message === 'TOKEN_MISSING') return i18n.t('workbench.harness.loginExpired')
  return error?.message || i18n.t('workbench.harness.requestFailed')
}

export function formatHarnessDuration(value) {
  if (value === null || value === undefined) return i18n.t('workbench.harness.streaming')
  if (value < 1000) return `${Math.max(0.1, value / 1000).toFixed(1)}s`
  if (value >= 60000) {
    const totalSeconds = Math.floor(value / 1000)
    const minutes = Math.floor(totalSeconds / 60)
    const seconds = totalSeconds % 60
    return seconds ? `${minutes}m ${seconds}s` : `${minutes}m`
  }
  return `${(value / 1000).toFixed(1)}s`
}

export function formatHarnessTotalDuration(value) {
  if (value === null || value === undefined) return ''
  return i18n.t('workbench.harness.totalDuration', { duration: formatHarnessDuration(value) })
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

function webSearchTarget(action, item) {
  if (action?.type === 'openPage') {
    const url = action.url || item?.query || ''
    try {
      return new URL(url).hostname.replace(/^www\./, '')
    } catch {
      return url
    }
  }

  if (action?.type === 'search') {
    const queries = action.queries?.length ? action.queries : [action.query || item?.query].filter(Boolean)
    const siteQuery = queries.find((query) => /(^|\s)site:/i.test(query))
    const site = siteQuery?.match(/(?:^|\s)site:([^\s]+)/i)?.[1]
    if (site) return site.replace(/^www\./, '')
    return queries[0] || ''
  }

  return item?.query || ''
}

function shortText(value, maxLength = 80) {
  const text = String(value || '').replace(/\s+/g, ' ').trim()
  if (text.length <= maxLength) return text
  return `${text.slice(0, maxLength - 1)}...`
}

function itemStatus(item, state) {
  const status = String(item?.status || '').toLowerCase()
  if (['failed', 'declined', 'completed'].includes(status)) return status
  return state === 'completed' ? 'completed' : 'running'
}

function statusKeyPrefix(base, item, state) {
  const status = itemStatus(item, state)
  if (status === 'failed') return `${base}Failed`
  if (status === 'declined') return `${base}Declined`
  if (status === 'completed') return `${base}Completed`
  return `${base}Started`
}

function formatWebSearchItem(item, state) {
  const target = webSearchTarget(item?.action, item)
  if (item?.action?.type === 'openPage') {
    if (!target) return i18n.t(state === 'completed' ? 'workbench.harness.webPageCompletedNoTarget' : 'workbench.harness.webPageStartedNoTarget').trim()
    return i18n.t(state === 'completed' ? 'workbench.harness.webPageCompleted' : 'workbench.harness.webPageStarted', { target }).trim()
  }
  if (!target) return i18n.t(state === 'completed' ? 'workbench.harness.webSearchCompletedNoTarget' : 'workbench.harness.webSearchStartedNoTarget').trim()
  return i18n.t(state === 'completed' ? 'workbench.harness.webSearchCompleted' : 'workbench.harness.webSearchStarted', { target }).trim()
}

function formatCommandExecutionItem(item, state) {
  const lines = [i18n.t(`workbench.harness.${statusKeyPrefix('commandExecution', item, state)}`, {
    command: item?.command || '',
  }).trim()]
  const output = item?.aggregatedOutput ?? item?.aggregated_output

  if (output) {
    lines.push(String(output).trim())
  }

  return lines.join('\n')
}

function formatFileChangeItem(item, state) {
  const files = (item?.changes || []).map((change) => change?.path).filter(Boolean)
  return i18n.t(`workbench.harness.${statusKeyPrefix('fileChange', item, state)}`, {
    count: files.length,
    files: shortText(files.join(', ')),
  }).trim()
}

function formatMcpToolCallItem(item, state) {
  return i18n.t(`workbench.harness.${statusKeyPrefix('mcpToolCall', item, state)}`, {
    server: item?.server || '',
    tool: item?.tool || '',
  }).trim()
}

function formatDynamicToolCallItem(item, state) {
  const tool = [item?.namespace, item?.tool].filter(Boolean).join('.')
  return i18n.t(`workbench.harness.${statusKeyPrefix('dynamicToolCall', item, state)}`, {
    tool,
  }).trim()
}

function formatCollabAgentToolCallItem(item, state) {
  return i18n.t(`workbench.harness.${statusKeyPrefix('collabAgentToolCall', item, state)}`, {
    tool: item?.tool || '',
  }).trim()
}

export function formatHarnessStreamItem(item, state = 'started') {
  const itemType = item?.type || 'item'
  const stateLabel = state === 'completed' ? 'completed' : 'started'

  if (itemType === 'webSearch') {
    return formatWebSearchItem(item, state)
  }

  if (itemType === 'reasoning') {
    if (state === 'completed') return ''
    const summaries = (item.summary || []).map((summary) => summary?.text || summary).filter(Boolean)
    const content = (item.content || []).map((part) => part?.text || part).filter(Boolean)
    const text = [...summaries, ...content].join('\n')
    return `${i18n.t(stateLabel === 'completed' ? 'workbench.harness.reasoningCompleted' : 'workbench.harness.reasoningStarted')}${text ? `\n${text}` : ''}`
  }

  if (itemType === 'commandExecution') return formatCommandExecutionItem(item, state)
  if (itemType === 'fileChange') return formatFileChangeItem(item, state)
  if (itemType === 'mcpToolCall') return formatMcpToolCallItem(item, state)
  if (itemType === 'dynamicToolCall') return formatDynamicToolCallItem(item, state)
  if (itemType === 'collabAgentToolCall') return formatCollabAgentToolCallItem(item, state)
  if (itemType === 'plan') return `${i18n.t(state === 'completed' ? 'workbench.harness.planCompleted' : 'workbench.harness.planStarted')}${item?.text ? `\n${item.text}` : ''}`
  if (itemType === 'imageView') return i18n.t('workbench.harness.imageView', { path: item?.path || '' }).trim()
  if (itemType === 'enteredReviewMode') return i18n.t('workbench.harness.enteredReviewMode').trim()
  if (itemType === 'exitedReviewMode') return i18n.t('workbench.harness.exitedReviewMode').trim()
  if (itemType === 'contextCompaction') return i18n.t('workbench.harness.contextCompaction').trim()

  const actionText = formatHarnessItemAction(item?.action, item)
  return `${i18n.t(state === 'completed' ? 'workbench.harness.genericCompleted' : 'workbench.harness.genericStarted', { type: itemType }).trim()}${actionText ? `\n${actionText}` : ''}`
}

function formatHarnessReply(data) {
  return data?.final_response || JSON.stringify(data ?? null, null, 2)
}

function normalizeHarnessGoal(value) {
  const goal = value?.goal || value?.result?.goal || value?.payload?.goal || null
  if (!goal || typeof goal !== 'object') return null
  return {
    ...goal,
    threadId: goal.threadId || goal.thread_id || '',
    tokenBudget: goal.tokenBudget ?? goal.token_budget ?? null,
    tokensUsed: goal.tokensUsed ?? goal.tokens_used ?? 0,
    timeUsedSeconds: goal.timeUsedSeconds ?? goal.time_used_seconds ?? 0,
  }
}

function formatCommandReply(command, result) {
  if (command === '/goal' || command.startsWith('/goal ')) {
    if (result?.error) return JSON.stringify(result, null, 2)
    if (result?.cleared) return i18n.t('workbench.harness.goalCleared')
    const goal = normalizeHarnessGoal(result)
    if (!goal) return i18n.t('workbench.harness.goalEmpty')
    const status = goal.status ? ` (${goal.status})` : ''
    return `${i18n.t('workbench.harness.goalUpdated')}: ${goal.objective || ''}${status}`
  }
  return JSON.stringify(result ?? null, null, 2)
}

function parseRawPayload(value) {
  if (!value || typeof value !== 'string') return value
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

function usageFromPayload(payload) {
  const usageSource = payload?.usage
    || payload?.token_usage
    || payload?.tokenUsage
    || payload?.result?.usage
    || payload?.raw_payload?.usage
  const last = usageSource?.last || usageSource?.total || null
  const id = payload?.id
    || payload?.turn_id
    || payload?.turnId
    || payload?.result?.id
    || payload?.raw_payload?.id
    || ''
  const model = payload?.model || payload?.result?.model || payload?.raw_payload?.model || ''
  const costEstimate = payload?.cost_estimate
    || payload?.costEstimate
    || payload?.result?.cost_estimate
    || payload?.raw_payload?.cost_estimate
    || null

  if (!id && !last && !model && !costEstimate) return null
  return { id, last, model, costEstimate }
}

function extractHarnessUsage(value) {
  const payload = parseRawPayload(value)
  const directUsage = usageFromPayload(payload) || usageFromPayload(payload?.payload)
  if (directUsage?.last) return directUsage

  const events = Array.isArray(payload?.events) ? payload.events : []
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index]
    const nestedUsage = usageFromPayload(event)
      || usageFromPayload(event?.payload)
      || usageFromPayload(event?.payload?.turn)
      || usageFromPayload(event?.payload?.item)
    if (nestedUsage?.last) {
      return {
        ...(directUsage || {}),
        ...nestedUsage,
        model: nestedUsage.model || directUsage?.model || payload?.model || '',
        costEstimate: nestedUsage.costEstimate || directUsage?.costEstimate || payload?.cost_estimate || null,
      }
    }
  }

  return directUsage || null
}

function hydratePersistedMessage(message) {
  return {
    id: message.id || createHarnessMessageId(message.role || 'persisted'),
    role: ['user', 'assistant', 'event', 'error'].includes(message.role) ? message.role : 'assistant',
    content: message.content || '',
    meta: message.duration_ms ? formatHarnessDuration(message.duration_ms) : '',
    status: message.status,
    usage: extractHarnessUsage(message.raw_payload),
  }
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
    return `${i18n.t('workbench.harness.imageGenerated')}\n\n![${i18n.t('workbench.harness.generatedImageAlt')}](${dataUrl})`
  }

  const status = item?.status || (state === 'completed' ? 'completed' : 'in_progress')
  if (state === 'completed' && !dataUrl) {
    return `${i18n.t('workbench.harness.imageGenerationCompletedNoPreview')}\n\n${i18n.t('workbench.harness.imageGenerationStatus', { status })}`
  }

  return i18n.t('workbench.harness.imageGenerationInProgress')
}

export function useHarnessWorkbench({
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
  const [goalsBySessionId, setGoalsBySessionId] = useState({})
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
  const activeGoal = activeSessionId ? goalsBySessionId[activeSessionId] || null : null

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
      setActiveSessionId((current) => {
        if (!current || nextSessions.some((session) => session.id === current)) return current
        const matchedSession = nextSessions.find((session) => session.thread_id === current || session.workbench_id === current)
        return matchedSession?.id || current
      })
      return nextSessions
    } catch (error) {
      handleError(error, i18n.t('workbench.harness.sessionsFailed'))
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

  const resetWorkbench = useCallback(() => {
    setActiveSessionId('')
    setMessages([])
    setGoalsBySessionId({})
  }, [])

  const loadSessionMessages = useCallback(async (sessionId) => {
    if (!token || !sessionId) {
      setMessages([])
      return []
    }
    try {
      const data = await listHarnessMessages(token, sessionId)
      const nextMessages = (data.messages || []).map(hydratePersistedMessage).filter((message) => message.content || message.role !== 'assistant')
      setMessages(nextMessages)
      return nextMessages
    } catch (error) {
      handleError(error, i18n.t('workbench.harness.sessionsFailed'))
      throw error
    }
  }, [handleError, token])

  const refreshGoal = useCallback(async (sessionId) => {
    if (!token || !sessionId) return null
    try {
      const data = await getHarnessGoal(token, sessionId)
      const goal = normalizeHarnessGoal(data)
      setGoalsBySessionId((current) => ({ ...current, [sessionId]: goal }))
      return goal
    } catch (error) {
      handleError(error, i18n.t('workbench.harness.goalFailed'))
      throw error
    }
  }, [handleError, token])

  const selectSession = useCallback((sessionId) => {
    setActiveSessionId(sessionId || '')
    if (sessionId) {
      loadSessionMessages(sessionId)
      refreshGoal(sessionId)
    } else {
      setMessages([])
    }
  }, [loadSessionMessages, refreshGoal])

  const selectSpace = useCallback((nextSpaceId) => {
    setSpaceId(nextSpaceId || DEFAULT_HARNESS_SPACE_ID)
    setActiveSessionId('')
    setMessages([])
    setGoalsBySessionId({})
  }, [])

  const deleteSession = useCallback(async (sessionId) => {
    if (!token || !sessionId) return false

    try {
      await endHarnessSession(token, sessionId)
      setSessions((current) => current.filter((session) => session.id !== sessionId))
      if (activeSessionId === sessionId) {
        setActiveSessionId('')
        setMessages([])
        setGoalsBySessionId((current) => {
          const next = { ...current }
          delete next[sessionId]
          return next
        })
      }
      return true
    } catch (error) {
      handleError(error, i18n.t('workbench.harness.sessionsFailed'))
      throw error
    }
  }, [activeSessionId, handleError, token])

  const startSession = useCallback(async ({ title = null } = {}) => {
    if (!token) return null

    try {
      const session = await createHarnessSession(token, {
        space_id: spaceId,
        agent_id: agentId,
        title,
      })
      setActiveSessionId(session.id)
      setMessages([])
      setGoalsBySessionId((current) => ({ ...current, [session.id]: null }))
      setSessions((current) => current.some((item) => item.id === session.id) ? current : [session, ...current])
      return session
    } catch (error) {
      handleError(error, i18n.t('workbench.harness.sessionsFailed'))
      throw error
    }
  }, [agentId, handleError, spaceId, token])

  const ensureSession = useCallback(async (content) => {
    if (activeSessionId) return activeSessionId

    const session = await startSession({ title: content?.slice(0, 80) || null })

    return session.id
  }, [activeSessionId, startSession])

  const sendPlainMessage = useCallback(async (sessionId, content) => {
    const data = await workbenchHarness(token, sessionId, {
      message: content,
      skill_names: skillNames,
      approval_mode: approvalMode,
    })
    setMessages((current) => [...current, {
      id: createHarnessMessageId('assistant'),
      role: 'assistant',
      content: formatHarnessReply(data),
      meta: data?.duration_ms ? formatHarnessDuration(data.duration_ms) : '',
      usage: extractHarnessUsage(data),
    }])
  }, [approvalMode, skillNames, token])

  const sendStreamingMessage = useCallback(async (sessionId, content) => {
    const streamItems = new Map()
    let turnId = ''
    let streamError = ''
    let imageProgressEntry = null
    let imageProgressTimer = null
    let turnProgressEntry = null
    let turnStartedAtMs = Date.now()
    let turnTimer = null

    const updateMeta = (elapsedMs) => (elapsedMs === null || elapsedMs === undefined ? '' : formatHarnessDuration(elapsedMs))
    const currentTurnId = () => turnId || `turn-${turnStartedAtMs}`
    const updateTurnMeta = (meta) => {
      const activeTurnId = currentTurnId()
      setMessages((current) => current.map((message) => (message.turnId === activeTurnId && message.role !== 'user' ? { ...message, turnMeta: meta } : message)))
    }
    const updateTurnUsage = (usage) => {
      if (!usage) return
      const activeTurnId = currentTurnId()
      setMessages((current) => current.map((message) => {
        if (message.turnId !== activeTurnId || message.role !== 'assistant') return message
        return {
          ...message,
          usage: {
            ...(message.usage || {}),
            ...usage,
            last: usage.last || message.usage?.last,
            costEstimate: usage.costEstimate || message.usage?.costEstimate,
            model: usage.model || message.usage?.model,
            id: usage.id || message.usage?.id,
          },
        }
      }))
    }
    const startTurnTimer = () => {
      if (turnTimer) return
      updateTurnMeta(formatHarnessDuration(100))
      turnTimer = window.setInterval(() => updateTurnMeta(formatHarnessDuration(Date.now() - turnStartedAtMs)), 100)
    }
    const updateRunningMeta = (entry) => {
      if (!entry?.startedAtMs) return
      updateMessage(entry.id, { meta: formatHarnessDuration(Date.now() - entry.startedAtMs) })
    }

    const startTurnProgress = (content = i18n.t('workbench.harness.working'), itemId = null) => {
      if (turnProgressEntry) {
        turnProgressEntry.turnId = turnProgressEntry.turnId || turnId
        turnProgressEntry.content = content || turnProgressEntry.content
        if (itemId) streamItems.set(itemId, turnProgressEntry)
        updateMessage(turnProgressEntry.id, {
          content: turnProgressEntry.content,
          status: 'running',
          turnId: turnProgressEntry.turnId,
        })
        return turnProgressEntry
      }

      const entry = {
        id: createHarnessMessageId('harness-turn-progress'),
        phase: 'turnProgress',
        content,
        elapsedMs: null,
        startedAtMs: Date.now(),
        turnId,
      }
      turnProgressEntry = entry
      if (itemId) streamItems.set(itemId, entry)
      setMessages((current) => [...current, {
        id: entry.id,
        role: 'event',
        content: entry.content,
        meta: '',
        status: 'running',
        turnId: entry.turnId,
      }])
      return entry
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
        meta: i18n.t('workbench.harness.streaming'),
        status: 'running',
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
        status: role === 'event' ? 'running' : undefined,
        turnId: entry.turnId,
      }])
      return entry
    }

    const updateStreamItem = (entry, contentText, completedAtMs, status = 'running') => {
      entry.content = contentText || entry.content
      entry.elapsedMs = entry.startedAtMs && completedAtMs ? Math.max(0, completedAtMs - entry.startedAtMs) : entry.elapsedMs
      entry.turnId = entry.turnId || turnId
      updateMessage(entry.id, {
        content: entry.content || '...',
        meta: updateMeta(entry.elapsedMs),
        status,
        turnId: entry.turnId,
      })
    }
    const removeStreamItem = (entry) => {
      if (!entry?.id) return
      setMessages((current) => current.filter((message) => message.id !== entry.id))
    }

    try {
      await streamHarnessWorkbench(token, sessionId, {
        message: content,
        skill_names: skillNames,
        approval_mode: approvalMode,
      }, {
        onNotification: (notification) => {
          const method = notification?.method
          const payload = notification?.payload || {}

          if (method === 'thread/goal/updated') {
            setGoalsBySessionId((current) => ({ ...current, [sessionId]: normalizeHarnessGoal(payload) }))
            return
          }

          if (method === 'thread/goal/cleared') {
            setGoalsBySessionId((current) => ({ ...current, [sessionId]: null }))
            return
          }

          if (method === 'turn/started') {
            turnId = payload.turn?.id || turnId
            turnStartedAtMs = payload.started_at_ms || Date.now()
            startTurnTimer()
            startTurnProgress()
            return
          }

          if (payload.turn_id) {
            turnId = payload.turn_id
          }
          updateTurnUsage(extractHarnessUsage(notification))

          // Agent messages are the visible answer; tool/reasoning items become compact progress rows.
          if (method === 'item/started' && payload.item?.type === 'agentMessage') {
            const entry = ensureStreamItem(payload.item.id, payload.item.phase || 'agentMessage')
            entry.startedAtMs = payload.started_at_ms ?? entry.startedAtMs
            updateMessage(entry.id, { meta: updateMeta(entry.elapsedMs), turnId: entry.turnId || turnId })
            return
          }

          if (method === 'item/started' && payload.item?.type === 'userMessage') {
            startTurnProgress()
            return
          }

          if (method.startsWith('item/') && payload.item?.type === 'userMessage') {
            return
          }

          if (method === 'item/started' && payload.item?.type === 'reasoning') {
            const entry = startTurnProgress(formatHarnessStreamItem(payload.item, 'started'), payload.item.id)
            entry.startedAtMs = payload.started_at_ms ?? entry.startedAtMs
            entry.turnId = entry.turnId || turnId
            updateMessage(entry.id, {
              content: entry.content,
              status: 'running',
              turnId: entry.turnId,
            })
            return
          }

          if (method === 'item/started' && payload.item?.type === 'imageGeneration') {
            const entry = startImageProgress(payload.item.id)
            entry.startedAtMs = payload.started_at_ms ?? entry.startedAtMs
            entry.turnId = entry.turnId || turnId
            updateMessage(entry.id, {
              content: formatImageGenerationContent(payload.item, 'started'),
              meta: updateMeta(entry.startedAtMs ? Date.now() - entry.startedAtMs : null) || i18n.t('workbench.harness.streaming'),
              status: 'running',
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
              status: 'completed',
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
            updateStreamItem(entry, payload.item.text || entry.content, payload.completed_at_ms, 'completed')
            return
          }

          if (method === 'item/completed' && payload.item) {
            if (payload.item.type === 'reasoning') {
              const entry = streamItems.get(payload.item.id) || turnProgressEntry
              removeStreamItem(entry)
              if (entry === turnProgressEntry) turnProgressEntry = null
              return
            }
            const entry = ensureStreamItem(payload.item.id, payload.item.type || 'item', 'event')
            updateStreamItem(entry, formatHarnessStreamItem(payload.item, 'completed'), payload.completed_at_ms, 'completed')
          }
        },
        onError: (data) => {
          streamError = data?.message || i18n.t('workbench.harness.streamFailed')
        },
        onDuration: (data) => {
          updateTurnUsage(extractHarnessUsage(data))
        },
      })
    } finally {
      if (imageProgressTimer) {
        window.clearInterval(imageProgressTimer)
        imageProgressTimer = null
      }
      if (turnTimer) {
        window.clearInterval(turnTimer)
        turnTimer = null
      }
      removeStreamItem(turnProgressEntry)
      turnProgressEntry = null
      updateTurnMeta(formatHarnessTotalDuration(Date.now() - turnStartedAtMs))
    }
    if (streamError) throw new HarnessRequestError(streamError)
  }, [approvalMode, skillNames, token, updateMessage])

  const sendMessage = useCallback(async (content, { mode = 'stream' } = {}) => {
    const trimmed = content?.trim()
    if (!trimmed || responding) return

    setResponding(true)
    setMessages((current) => [...current, { id: createHarnessMessageId('user'), role: 'user', content: trimmed }])

    let currentSessionId = activeSessionId
    try {
      const sessionId = await ensureSession(trimmed)
      currentSessionId = sessionId
      if (trimmed.startsWith('/')) {
        const data = await runHarnessCommand(token, sessionId, { command: trimmed })
        const goal = normalizeHarnessGoal(data)
        if (trimmed === '/goal' || trimmed.startsWith('/goal ')) {
          setGoalsBySessionId((current) => ({
            ...current,
            [sessionId]: data?.result?.cleared ? null : goal,
          }))
        }
        setMessages((current) => [...current, {
          id: createHarnessMessageId('assistant-command'),
          role: 'assistant',
          content: formatCommandReply(data?.command || trimmed, data?.result),
        }])
        return
      }
      setSessions((current) => current.map((session) => (
        session.id === sessionId ? { ...session, running: true, state: 'running' } : session
      )))
      if (mode === 'plain') {
        await sendPlainMessage(sessionId, trimmed)
      } else {
        await sendStreamingMessage(sessionId, trimmed)
      }
    } catch (error) {
      const message = handleError(error, i18n.t('workbench.harness.chatFailed'))
      setMessages((current) => [...current, { id: createHarnessMessageId('error'), role: 'error', content: message }])
    } finally {
      try {
        await refreshSessions()
        if (currentSessionId) await refreshGoal(currentSessionId)
      } catch {
        // refreshSessions already renders the user-facing notification.
      }
      setResponding(false)
    }
  }, [activeSessionId, ensureSession, handleError, refreshGoal, refreshSessions, responding, sendPlainMessage, sendStreamingMessage, token])

  return {
    activeSession,
    activeSessionId,
    activeGoal,
    agentId,
    approvalMode,
    messages,
    deleteSession,
    refreshSessions,
    resetWorkbench,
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
    startSession,
    status,
  }
}
