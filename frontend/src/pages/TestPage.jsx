import { useEffect, useMemo, useState } from 'react'
import {
  Button,
  Group,
  MultiSelect,
  Paper,
  ScrollArea,
  Select,
  SimpleGrid,
  Stack,
  Tabs,
  Table,
  Text,
  TextInput,
  Textarea,
  Title,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconAlertTriangle, IconCheck, IconDatabase, IconInfoCircle, IconLoader2, IconSend, IconX } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'
import { chatCodex, createCodexSession, endCodexSession, listCodexSessions, runCodexCommand, streamChatCodex } from '../entities/codex/codexApi'
import { testPageStyles as styles } from './testPageStyles'

const API_BASE = import.meta.env.VITE_API_BASE || ''

function isCodexAuthError(error) {
  if (error?.status === 401 || error?.message === 'Could not validate credentials' || error?.message === 'TOKEN_MISSING') {
    return true
  }

  return false
}

function codexErrorMessage(error) {
  if (isCodexAuthError(error)) return 'Login expired. Please sign in again.'

  return error?.message || 'Request failed'
}

function createHistoryId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function formatCodexReply(data) {
  return data?.final_response || JSON.stringify(data ?? null, null, 2)
}

async function requestJson(path, options) {
  const response = await fetch(`${API_BASE}/api${path}`, options)
  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(data.detail || 'Request failed')
  }

  return data
}

function showLoadingNotification(t) {
  const id = 'test-loading-notification'

  notifications.show({
    id,
    loading: true,
    title: t('test.notifications.loadingTitle'),
    message: t('test.notifications.loadingMessage'),
    autoClose: false,
    withCloseButton: false,
  })

  window.setTimeout(() => {
    notifications.update({
      id,
      color: 'green',
      icon: <IconCheck size={18} />,
      loading: false,
      title: t('test.notifications.loadingDoneTitle'),
      message: t('test.notifications.loadingDoneMessage'),
      autoClose: 2500,
      withCloseButton: true,
    })
  }, 1400)
}

function getNotificationCases(t) {
  return [{
    label: t('test.notifications.successLabel'),
    description: t('test.notifications.successDescription'),
    action: () => notifications.show({
      color: 'green',
      icon: <IconCheck size={18} />,
      title: t('notifications.createSpaceSuccessTitle'),
      message: 'HomeClaw',
    }),
  },
  {
    label: t('test.notifications.errorLabel'),
    description: t('test.notifications.errorDescription'),
    action: () => notifications.show({
      color: 'red',
      icon: <IconX size={18} />,
      title: t('notifications.spacesLoadFailedTitle'),
      message: t('notifications.spacesLoadFailedMessage'),
    }),
  },
  {
    label: t('test.notifications.warningLabel'),
    description: t('test.notifications.warningDescription'),
    action: () => notifications.show({
      color: 'yellow',
      icon: <IconAlertTriangle size={18} />,
      title: t('test.notifications.expiringTitle'),
      message: t('test.notifications.expiringMessage'),
    }),
  },
  {
    label: t('test.notifications.infoLabel'),
    description: t('test.notifications.infoDescription'),
    action: () => notifications.show({
      color: 'blue',
      icon: <IconInfoCircle size={18} />,
      title: t('test.notifications.syncTitle'),
      message: t('test.notifications.syncMessage'),
    }),
  },
  {
    label: t('test.notifications.loadingLabel'),
    description: t('test.notifications.loadingDescription'),
    action: () => showLoadingNotification(t),
  },
  {
    label: t('test.notifications.persistentLabel'),
    description: t('test.notifications.persistentDescription'),
    action: () => notifications.show({
      color: 'gray',
      icon: <IconLoader2 size={18} />,
      title: t('test.notifications.persistentTitle'),
      message: t('test.notifications.persistentMessage'),
      autoClose: false,
    }),
  },
  {
    label: t('test.notifications.longCopyLabel'),
    description: t('test.notifications.longCopyDescription'),
    action: () => notifications.show({
      color: 'grape',
      title: t('test.notifications.longTitle'),
      message: t('test.notifications.longMessage'),
    }),
  },
  {
    label: t('test.notifications.cleanAllLabel'),
    description: t('test.notifications.cleanAllDescription'),
    action: () => notifications.clean(),
  },
  ]
}

function ValueCell({ value }) {
  if (value === null || value === undefined) {
    return <Text className={styles.nullValue}>NULL</Text>
  }

  if (typeof value === 'object') {
    return JSON.stringify(value)
  }

  return String(value)
}

function ResultTable({ columns = [], rows = [] }) {
  const { t } = useTranslation()

  if (!columns.length) {
    return <Text className={styles.emptyState}>{t('test.database.noColumns')}</Text>
  }

  return (
    <ScrollArea className={styles.tableScroll}>
      <Table className={styles.dataTable} striped highlightOnHover withTableBorder withColumnBorders>
        <Table.Thead>
          <Table.Tr>
            {columns.map((column) => <Table.Th key={column}>{column}</Table.Th>)}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.length ? rows.map((row, rowIndex) => (
            <Table.Tr key={rowIndex}>
              {columns.map((column) => (
                <Table.Td key={column}><ValueCell value={row[column]} /></Table.Td>
              ))}
            </Table.Tr>
          )) : (
            <Table.Tr>
              <Table.Td colSpan={columns.length}>{t('common.noRows')}</Table.Td>
            </Table.Tr>
          )}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  )
}

function DatabaseTab() {
  const [tables, setTables] = useState([])
  const [selectedTable, setSelectedTable] = useState('')
  const [schema, setSchema] = useState(null)
  const [preview, setPreview] = useState({ columns: [], rows: [] })
  const [sql, setSql] = useState('SELECT * FROM spaces LIMIT 50;')
  const [queryResult, setQueryResult] = useState({ columns: [], rows: [] })
  const [loading, setLoading] = useState(false)
  const { t } = useTranslation()

  const tableOptions = useMemo(() => tables.map((table) => ({ value: table, label: table })), [tables])

  useEffect(() => {
    async function loadTables() {
      try {
        const data = await requestJson('/dev/db/tables')
        setTables(data.tables)
        setSelectedTable((current) => current || data.tables[0] || '')
      } catch (error) {
        notifications.show({ color: 'red', title: t('test.database.tablesLoadFailed'), message: error.message })
      }
    }

    loadTables()
  }, [])

  useEffect(() => {
    if (!selectedTable) return

    async function loadTable() {
      setLoading(true)
      try {
        const [schemaData, rowsData] = await Promise.all([
          requestJson(`/dev/db/tables/${encodeURIComponent(selectedTable)}/schema`),
          requestJson(`/dev/db/tables/${encodeURIComponent(selectedTable)}/rows?limit=50`),
        ])
        setSchema(schemaData)
        setPreview(rowsData)
      } catch (error) {
        notifications.show({ color: 'red', title: t('test.database.tableLoadFailed'), message: error.message })
      } finally {
        setLoading(false)
      }
    }

    loadTable()
  }, [selectedTable])

  async function runSql() {
    setLoading(true)
    try {
      const data = await requestJson('/dev/db/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql, limit: 200 }),
      })
      setQueryResult(data)
      notifications.show({ color: 'green', title: t('test.database.sqlSuccess'), message: t('test.database.rowsReturned', { count: data.rows.length }) })
    } catch (error) {
      notifications.show({ color: 'red', title: t('test.database.sqlFailed'), message: error.message })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Stack gap={16}>
      <Paper className={styles.dbPanel}>
        <Group className={styles.panelHeader}>
          <Stack gap={2}>
            <Text className={styles.panelTitle}>{t('test.database.tables')}</Text>
            <Text className={styles.panelSubtitle}>{t('test.database.tablesDescription')}</Text>
          </Stack>
          <Select
            className={styles.tableSelect}
            data={tableOptions}
            value={selectedTable}
            onChange={(value) => setSelectedTable(value || '')}
            searchable
            placeholder={t('test.database.selectTable')}
          />
        </Group>

        <SimpleGrid cols={{ base: 1, lg: 2 }} spacing={14}>
          <Paper className={styles.innerPanel}>
            <Text className={styles.innerTitle}>{t('test.database.schema')}</Text>
            <ResultTable
              columns={['name', 'type', 'nullable', 'default']}
              rows={schema?.columns || []}
            />
          </Paper>
          <Paper className={styles.innerPanel}>
            <Text className={styles.innerTitle}>{t('test.database.preview')} {loading ? '...' : ''}</Text>
            <ResultTable columns={preview.columns} rows={preview.rows} />
          </Paper>
        </SimpleGrid>
      </Paper>

      <Paper className={styles.dbPanel}>
        <Group className={styles.panelHeader}>
          <Stack gap={2}>
            <Text className={styles.panelTitle}>{t('test.database.readOnlySql')}</Text>
            <Text className={styles.panelSubtitle}>{t('test.database.readOnlyDescription')}</Text>
          </Stack>
          <Button onClick={runSql} loading={loading} leftSection={<IconDatabase size={17} stroke={1.8} />}>
            {t('test.database.runSql')}
          </Button>
        </Group>

        <Textarea
          classNames={{ input: styles.sqlInput }}
          value={sql}
          autosize
          minRows={5}
          maxRows={12}
          onChange={(event) => setSql(event.currentTarget.value)}
        />

        <Paper className={styles.queryResult}>
          <Text className={styles.innerTitle}>{t('test.database.queryResult')}</Text>
          <ResultTable columns={queryResult.columns} rows={queryResult.rows} />
        </Paper>
      </Paper>
    </Stack>
  )
}

function NotificationsTab() {
  const { t } = useTranslation()
  const notificationCases = getNotificationCases(t)

  return (
    <Stack gap={24}>
      <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }} spacing={14}>
        {notificationCases.map((item) => (
          <Paper className={styles.caseCard} key={item.label}>
            <Stack gap={10}>
              <Stack gap={2}>
                <Text className={styles.caseTitle}>{item.label}</Text>
                <Text className={styles.caseDescription}>{item.description}</Text>
              </Stack>
              <Button className={styles.caseButton} variant="light" onClick={item.action}>
                {t('common.trigger')}
              </Button>
            </Stack>
          </Paper>
        ))}
      </SimpleGrid>

      <Group className={styles.footer}>
        <Button component="a" href="/" variant="subtle">{t('common.backToApp')}</Button>
        <Button variant="subtle" color="red" onClick={() => notifications.cleanQueue()}>{t('common.clearQueue')}</Button>
      </Group>
    </Stack>
  )
}

const CODEX_SKILL_OPTIONS = [
  { value: 'backend-code', label: 'backend-code' },
  { value: 'frontend-code', label: 'frontend-code' },
  { value: 'space-context', label: 'space-context' },
]

const CODEX_QUICK_COMMANDS = ['/status', '/help', '/skills', '/model', '/sessions']

function CodexTab() {
  const location = useLocation()
  const navigate = useNavigate()
  const [spaceId, setSpaceId] = useState('demo-space')
  const [agentId, setAgentId] = useState('codex')
  const [sessions, setSessions] = useState([])
  const [activeSessionId, setActiveSessionId] = useState('')
  const [approvalMode, setApprovalMode] = useState('deny_all')
  const [skillNames, setSkillNames] = useState([])
  const [message, setMessage] = useState('你好，介绍一下你当前的 workspace 和你能做什么。')
  const [status, setStatus] = useState(null)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(false)
  const token = localStorage.getItem('token') || ''

  const activeSession = useMemo(
    () => sessions.find((session) => session.id === activeSessionId) || null,
    [sessions, activeSessionId],
  )

  const sessionOptions = useMemo(() => sessions.map((session) => ({
    value: session.id,
    label: `${session.title || session.id.slice(0, 8)} · ${new Date(session.updated_at).toLocaleTimeString()}`,
  })), [sessions])

  function redirectToLoginOnAuthError(error) {
    if (!isCodexAuthError(error)) return false

    localStorage.removeItem('token')
    notifications.show({
      color: 'red',
      title: 'Session expired',
      message: codexErrorMessage(error),
    })
    navigate('/login', { replace: true, state: { from: location } })
    return true
  }

  async function refreshStatus() {
    if (!token) {
      notifications.show({ color: 'red', title: 'Codex token missing', message: 'Please login before using /test Codex.' })
      return
    }
    setLoading(true)
    try {
      const data = await listCodexSessions(token, { space_id: spaceId, agent_id: agentId })
      setStatus(data)
      setSessions(data.sessions || [])
      setActiveSessionId((current) => {
        if (current && (data.sessions || []).some((session) => session.id === current)) return current
        return data.sessions?.[0]?.id || ''
      })
    } catch (error) {
      if (redirectToLoginOnAuthError(error)) return
      notifications.show({ color: 'red', title: 'Codex status failed', message: codexErrorMessage(error) })
    } finally {
      setLoading(false)
    }
  }

  async function handleCreateSession() {
    if (!spaceId.trim() || !agentId.trim()) return
    setLoading(true)
    try {
      const data = await createCodexSession(token, {
        space_id: spaceId.trim(),
        agent_id: agentId.trim(),
        title: message.trim() ? message.trim().slice(0, 80) : null,
      })
      setActiveSessionId(data.id)
      setHistory([])
      await refreshStatus()
      notifications.show({ color: 'green', title: 'Codex session created', message: data.id })
    } catch (error) {
      if (redirectToLoginOnAuthError(error)) return
      notifications.show({ color: 'red', title: 'Codex session create failed', message: codexErrorMessage(error) })
    } finally {
      setLoading(false)
    }
  }

  async function handleEndSession() {
    if (!activeSessionId) return
    setLoading(true)
    try {
      await endCodexSession(token, activeSessionId)
      setActiveSessionId('')
      setHistory([])
      await refreshStatus()
      notifications.show({ color: 'green', title: 'Codex session ended', message: activeSessionId })
    } catch (error) {
      if (redirectToLoginOnAuthError(error)) return
      notifications.show({ color: 'red', title: 'Codex session end failed', message: codexErrorMessage(error) })
    } finally {
      setLoading(false)
    }
  }

  function updateHistoryItem(id, updater) {
    setHistory((items) => items.map((item) => {
      if (item.id !== id) return item
      const patch = typeof updater === 'function' ? updater(item) : updater
      return { ...item, ...patch }
    }))
  }

  async function sendStreamingChat(sessionId, userMessage) {
    const streamItems = new Map()
    let turnId = ''
    let durationMs = null
    let streamError = ''
    let fallbackId = ''
    let errorRendered = false

    const updateMeta = (phase = 'agentMessage') => {
      const durationText = durationMs === null ? 'streaming' : `${durationMs}ms`
      return `${spaceId}/${agentId} · ${phase} · ${durationText}${turnId ? ` · turn ${turnId}` : ''}`
    }

    const ensureStreamItem = (itemId, phase) => {
      const key = itemId || 'fallback'
      const current = streamItems.get(key)
      if (current) {
        if (phase) current.phase = phase
        return current
      }

      const historyId = createHistoryId(`codex-${key}`)
      const entry = { id: historyId, text: '', phase: phase || 'agentMessage' }
      streamItems.set(key, entry)
      setHistory((items) => [...items, {
        id: historyId,
        role: 'codex',
        text: '',
        meta: updateMeta(entry.phase),
      }])
      return entry
    }

    const updateStreamMeta = () => {
      streamItems.forEach((entry) => {
        updateHistoryItem(entry.id, { meta: updateMeta(entry.phase) })
      })
    }

    await streamChatCodex(token, sessionId, {
      message: userMessage,
      skill_names: skillNames,
      approval_mode: approvalMode,
    }, {
      onNotification: (notification) => {
        const method = notification?.method
        const payload = notification?.payload || {}

        if (method === 'item/started' && payload.item?.type === 'agentMessage') {
          ensureStreamItem(payload.item.id, payload.item.phase || 'agentMessage')
          return
        }

        if (method === 'item/agentMessage/delta') {
          const entry = ensureStreamItem(payload.item_id)
          entry.text += payload.delta || ''
          updateHistoryItem(entry.id, {
            text: entry.text || '...',
            meta: updateMeta(entry.phase),
          })
          return
        }

        if (method === 'item/completed' && payload.item?.type === 'agentMessage') {
          const entry = ensureStreamItem(payload.item.id, payload.item.phase || 'agentMessage')
          entry.text = payload.item.text || entry.text
          updateHistoryItem(entry.id, {
            text: entry.text || '...',
            meta: updateMeta(entry.phase),
          })
          return
        }

        if (method === 'turn/completed') {
          turnId = payload.turn?.id || turnId
          durationMs = payload.turn?.duration_ms ?? durationMs
          updateStreamMeta()
        }
      },
      onDuration: (data) => {
        durationMs = data?.duration_ms ?? durationMs
        if (!streamItems.size) {
          const entry = ensureStreamItem('empty')
          entry.text = '(empty response)'
          updateHistoryItem(entry.id, { text: entry.text })
        }
        updateStreamMeta()
      },
      onError: (data) => {
        streamError = data?.message || 'Codex stream failed'
        fallbackId = fallbackId || createHistoryId('error')
        if (errorRendered) {
          updateHistoryItem(fallbackId, { text: streamError, meta: updateMeta('error') })
        } else {
          errorRendered = true
          setHistory((items) => [...items, {
            id: fallbackId,
            role: 'error',
            text: streamError,
            meta: updateMeta('error'),
          }])
        }
      },
    })

    if (streamError) {
      throw Object.assign(new Error(streamError), { alreadyRendered: true })
    }
  }

  async function sendPlainChat(sessionId, userMessage) {
    const data = await chatCodex(token, sessionId, {
      message: userMessage,
      skill_names: skillNames,
      approval_mode: approvalMode,
    })
    setHistory((items) => [...items, {
      id: createHistoryId('codex'),
      role: 'codex',
      text: formatCodexReply(data),
      meta: `${spaceId}/${agentId} · ${data.duration_ms || 0}ms · turn ${data.id}`,
    }])
  }

  async function handleChat(mode = 'stream') {
    if (!message.trim()) return
    setLoading(true)
    const userMessage = message.trim()
    setMessage('')
    setHistory((items) => [...items, { id: createHistoryId('user'), role: 'user', text: userMessage }])
    try {
      let sessionId = activeSessionId
      if (!sessionId) {
        const session = await createCodexSession(token, {
          space_id: spaceId.trim(),
          agent_id: agentId.trim(),
          title: userMessage.slice(0, 80),
        })
        sessionId = session.id
        setActiveSessionId(session.id)
      }

      if (CODEX_QUICK_COMMANDS.includes(userMessage)) {
        if (userMessage === '/status') {
          await refreshStatus()
        }
        const commandData = await runCodexCommand(token, sessionId, {
          command: userMessage,
        })
        setHistory((items) => [...items, {
          role: 'codex',
          text: JSON.stringify(commandData ?? null, null, 2),
          meta: `${spaceId}/${agentId} · ${sessionId}`,
        }])
        return
      }

      if (mode === 'plain') {
        await sendPlainChat(sessionId, userMessage)
      } else {
        await sendStreamingChat(sessionId, userMessage)
      }
      await refreshStatus()
    } catch (error) {
      if (redirectToLoginOnAuthError(error)) return
      const messageText = codexErrorMessage(error)
      if (!error?.alreadyRendered) {
        setHistory((items) => [...items, { id: createHistoryId('error'), role: 'error', text: messageText }])
      }
      notifications.show({ color: 'red', title: 'Codex chat failed', message: messageText })
    } finally {
      setLoading(false)
    }
  }

  async function handleQuickCommand(command) {
    setMessage('')
    setLoading(true)
    setHistory((items) => [...items, { id: createHistoryId('user'), role: 'user', text: command }])
    try {
      let sessionId = activeSessionId
      if (!sessionId) {
        const session = await createCodexSession(token, {
          space_id: spaceId.trim(),
          agent_id: agentId.trim(),
          title: command,
        })
        sessionId = session.id
        setActiveSessionId(session.id)
      }

      if (CODEX_QUICK_COMMANDS.includes(command)) {
        if (command === '/status') {
          await refreshStatus()
        }
        const commandData = await runCodexCommand(token, sessionId, {
          command,
        })
        setHistory((items) => [...items, {
          role: 'codex',
          text: JSON.stringify(commandData ?? null, null, 2),
          meta: `${spaceId}/${agentId} · ${sessionId}`,
        }])
        return
      }

      await sendStreamingChat(sessionId, command)
      await refreshStatus()
    } catch (error) {
      if (redirectToLoginOnAuthError(error)) return
      const messageText = codexErrorMessage(error)
      if (!error?.alreadyRendered) {
        setHistory((items) => [...items, { id: createHistoryId('error'), role: 'error', text: messageText }])
      }
      notifications.show({ color: 'red', title: 'Codex command failed', message: messageText })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Stack gap={16}>
      <Paper className={styles.dbPanel}>
        <Group className={styles.panelHeader}>
          <Stack gap={2}>
            <Text className={styles.panelTitle}>Codex Sessions</Text>
            <Text className={styles.panelSubtitle}>Choose a Space and agent, then create or continue a Codex session.</Text>
            <Text className={styles.panelSubtitle}>Codex Version: {status?.codex_version || '-'}</Text>
          </Stack>
          <Group gap={8}>
            <Button variant="light" onClick={refreshStatus} loading={loading}>Refresh</Button>
            <Button onClick={handleCreateSession} loading={loading}>New Session</Button>
            <Button color="red" variant="light" onClick={handleEndSession} loading={loading} disabled={!activeSessionId}>End Session</Button>
          </Group>
        </Group>

        <SimpleGrid cols={{ base: 1, md: 2, xl: 4 }} spacing={12}>
          <TextInput
            label="Space ID"
            value={spaceId}
            onChange={(event) => {
              setSpaceId(event.currentTarget.value)
              setActiveSessionId('')
              setHistory([])
            }}
          />
          <TextInput
            label="Agent ID"
            value={agentId}
            onChange={(event) => {
              setAgentId(event.currentTarget.value)
              setActiveSessionId('')
              setHistory([])
            }}
          />
          <Select
            label="Session"
            data={sessionOptions}
            value={activeSessionId}
            onChange={(value) => {
              setActiveSessionId(value || '')
              setHistory([])
            }}
            placeholder="New chat will create one"
            clearable
          />
          <Select
            label="Approval"
            data={[{ value: 'deny_all', label: 'deny_all' }, { value: 'auto_review', label: 'auto_review' }]}
            value={approvalMode}
            onChange={(value) => setApprovalMode(value || 'deny_all')}
          />
          <MultiSelect
            label="Skills"
            data={CODEX_SKILL_OPTIONS}
            value={skillNames}
            onChange={setSkillNames}
            clearable
          />
        </SimpleGrid>

        {activeSession ? (
          <Paper className={styles.queryResult}>
            <Text className={styles.innerTitle}>Active Session</Text>
            <Text className={styles.panelSubtitle}>{activeSession.id} · thread {activeSession.thread_id || 'not started'}</Text>
          </Paper>
        ) : null}

        <Group className={styles.codexStatusBar}>
          <Text className={styles.panelSubtitle}>Client: {status?.client_running ? 'running' : 'idle'}</Text>
          <Text className={styles.panelSubtitle}>Sessions: {status?.sessions?.length || 0}</Text>
        </Group>
      </Paper>

      <Paper className={styles.chatPanel}>
        <Stack className={styles.chatShell} gap={0}>
          <Group className={styles.chatHeader}>
            <Stack gap={2}>
              <Text className={styles.panelTitle}>Codex Chat</Text>
              <Text className={styles.panelSubtitle}>Normal chat returns one response; streaming chat renders deltas as they arrive.</Text>
            </Stack>
            <Group gap={8}>
              {CODEX_QUICK_COMMANDS.map((command) => (
                <Button key={command} variant="light" size="xs" onClick={() => handleQuickCommand(command)} loading={loading}>
                  {command}
                </Button>
              ))}
              <Button color="gray" variant="light" size="xs" onClick={() => setHistory([])} disabled={!history.length || loading}>
                Clear
              </Button>
            </Group>
          </Group>

          <ScrollArea className={styles.chatMessages}>
            <Stack gap={12}>
              {history.length ? history.map((item, index) => (
                <Paper key={item.id || index} className={`${styles.chatBubble} ${item.role === 'user' ? styles.userBubble : ''} ${item.role === 'error' ? styles.errorBubble : ''}`}>
                  <Group className={styles.messageHeader}>
                    <Text className={styles.messageRole}>{item.role}</Text>
                    {item.meta ? <Text className={styles.messageMeta}>{item.meta}</Text> : null}
                  </Group>
                  <Text className={styles.chatText}>{item.text}</Text>
                </Paper>
              )) : (
                <Paper className={styles.emptyChat}>
                  <Text className={styles.panelSubtitle}>Start a session, then send a normal or streaming message.</Text>
                </Paper>
              )}
            </Stack>
          </ScrollArea>

          <Stack className={styles.composer} gap={10}>
            <Textarea
              value={message}
              minRows={3}
              maxRows={8}
              autosize
              onChange={(event) => setMessage(event.currentTarget.value)}
              placeholder="Say hi to Codex..."
            />
            <Group className={styles.composerActions}>
              <Button variant="light" leftSection={<IconSend size={16} />} onClick={() => handleChat('plain')} loading={loading}>
                Normal Chat
              </Button>
              <Button leftSection={<IconSend size={16} />} onClick={() => handleChat('stream')} loading={loading}>
                Stream Chat
              </Button>
            </Group>
          </Stack>
        </Stack>
      </Paper>
    </Stack>
  )
}

export default function TestPage() {
  const { t } = useTranslation()

  return (
    <main className={styles.page}>
      <Stack className={styles.content} gap={24}>
        <Stack gap={6}>
          <Title className={styles.title}>{t('test.title')}</Title>
          <Text className={styles.subtitle}>{t('test.subtitle')}</Text>
        </Stack>

        <Tabs defaultValue="notifications" classNames={{ tab: styles.tab, panel: styles.tabPanel }}>
          <Tabs.List>
            <Tabs.Tab value="notifications">{t('test.tabs.notifications')}</Tabs.Tab>
            <Tabs.Tab value="database">{t('test.tabs.database')}</Tabs.Tab>
            <Tabs.Tab value="codex">Codex</Tabs.Tab>
          </Tabs.List>

          <Tabs.Panel value="notifications">
            <NotificationsTab />
          </Tabs.Panel>
          <Tabs.Panel value="database">
            <DatabaseTab />
          </Tabs.Panel>
          <Tabs.Panel value="codex">
            <CodexTab />
          </Tabs.Panel>
        </Tabs>
      </Stack>
    </main>
  )
}
