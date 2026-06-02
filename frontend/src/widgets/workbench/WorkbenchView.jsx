import { useEffect, useMemo, useRef, useState } from 'react'
import { ActionIcon, Box, Button, Group, Menu, ScrollArea, Stack, Text, TextInput, ThemeIcon, UnstyledButton } from '@mantine/core'
import { IconArrowUpRight, IconCheck, IconChevronDown, IconCopy, IconDots, IconInfoCircle, IconPlus, IconSearch, IconSparkles } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { DEFAULT_HARNESS_SPACE_ID, useHarnessWorkbench } from '../../entities/harness/useHarnessWorkbench'
import AIChatComposer from '../../shared/ui/AIChatComposer'
import MarkdownContent, { InlineCode } from '../../shared/ui/MarkdownContent'
import { AddInputModal } from '../sources/SourcesView'
import { workspaceStyles as styles } from '../workspace/workspaceStyles'

export function buildMessageGroups(messages) {
  const groups = []

  for (const message of messages) {
    if (message.role === 'user') {
      groups.push({ id: message.id, role: 'user', messages: [message] })
      continue
    }

    const groupId = message.turnId || message.id
    const previous = groups[groups.length - 1]
    if (previous && previous.role !== 'user' && previous.groupId === groupId) {
      previous.messages.push(message)
    } else {
      groups.push({ id: groupId, groupId, role: 'assistant', messages: [message] })
    }
  }

  return groups
}

function formatSessionTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatRelativeSessionTime(value) {
  if (!value) return ''
  const date = new Date(value)
  const time = date.getTime()
  if (Number.isNaN(time)) return ''
  const diffSeconds = Math.max(0, Math.floor((Date.now() - time) / 1000))
  if (diffSeconds < 60) return `${diffSeconds || 1}s ago`
  const diffMinutes = Math.floor(diffSeconds / 60)
  if (diffMinutes < 60) return `${diffMinutes}m ago`
  const diffHours = Math.floor(diffMinutes / 60)
  if (diffHours < 24) return `${diffHours}h ago`
  const diffDays = Math.floor(diffHours / 24)
  if (diffDays < 7) return `${diffDays}d ago`
  return formatSessionTime(value)
}

const DEFAULT_SESSION_TITLES = new Set(['New chat', '新聊天'])

function isDefaultSessionTitle(title, fallbackTitle = '') {
  const value = String(title || '').trim()
  return !value || value === fallbackTitle || DEFAULT_SESSION_TITLES.has(value)
}

function isEmptySession(session, defaultTitle = '') {
  const title = String(session?.title || '').trim()
  return isDefaultSessionTitle(title, defaultTitle) && !session?.first_user_message && !session?.last_message && !session?.last_message_at
}

function sessionTitle(session, fallbackTitle = '') {
  if (!session) return ''
  const title = String(session.title || '').trim()
  if (!isDefaultSessionTitle(title, fallbackTitle)) return title
  return session.first_user_message || session.last_message || (isEmptySession(session, fallbackTitle) ? fallbackTitle : session.id?.slice(0, 8)) || ''
}

function sessionState(session) {
  if (session?.running || session?.state === 'running') return 'running'
  if (session?.state === 'failed') return 'failed'
  return 'succeeded'
}

function spaceLabelForSession(spaces, session) {
  const spaceId = session?.space_id
  const space = spaces.find((item) => item.id === spaceId || item.biz_id === spaceId)
  return space?.name || space?.title || spaceId || session?.agent_id || ''
}

function spaceLabelForId(spaces, spaceId) {
  const space = spaces.find((item) => item.id === spaceId || item.biz_id === spaceId)
  return space?.name || space?.title || spaceId || ''
}

function spaceIdForOption(space) {
  return space?.id || space?.biz_id || space?.value || ''
}

function copyText(value) {
  const text = String(value || '')
  if (!text || !navigator?.clipboard?.writeText) return
  navigator.clipboard.writeText(text).catch(() => {})
}

function WorkbenchSessionModule({
  activeSessionId,
  disabled,
  onDeleteSession,
  onNewSession,
  onSelectSession,
  sessions,
  spaces,
}) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const spaceById = useMemo(() => new Map(spaces.map((space) => [space.id, space])), [spaces])
  const defaultSessionTitle = t('workbench.sessions.defaultTitle')
  const filteredSessions = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return sessions
    return sessions.filter((session) => {
      const space = spaceById.get(session.space_id)
      const haystack = [
        sessionTitle(session, defaultSessionTitle),
        space?.name,
        space?.title,
        session.space_id,
        session.agent_id,
        session.id,
        session.thread_id,
        session.first_user_message,
      ].filter(Boolean).join(' ').toLowerCase()
      return haystack.includes(needle)
    })
  }, [defaultSessionTitle, query, sessions, spaceById])

  return (
    <Box className={styles.sessionModule} aria-label={t('workbench.sessions.moduleLabel')}>
      <Group className={styles.sessionModuleHeader} justify="space-between" align="center" gap={12}>
        <Text className={styles.sessionModuleTitle}>{t('workbench.sessions.title')}</Text>
        <Group gap={6} wrap="nowrap">
          <Button
            className={styles.sessionNewButton}
            disabled={disabled}
            leftSection={<IconPlus size={15} stroke={1.8} />}
            onClick={onNewSession}
            variant="subtle"
          >
            {t('workbench.newSession')}
          </Button>
        </Group>
      </Group>

      <TextInput
        aria-label={t('workbench.sessions.searchLabel')}
        className={styles.sessionSearch}
        disabled={disabled}
        leftSection={<IconSearch size={17} stroke={1.8} />}
        placeholder={t('workbench.sessions.searchPlaceholder')}
        rightSection={<span className={styles.sessionSearchShortcut}>⌘K</span>}
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
      />

      <ScrollArea className={styles.sessionListScroll} type="never">
        <Stack className={styles.sessionList} gap={0}>
          {filteredSessions.length ? filteredSessions.map((session) => {
            const isActive = session.id === activeSessionId
            const state = sessionState(session)
            const spaceLabel = spaceLabelForSession(spaces, session)
            const timeLabel = formatRelativeSessionTime(session.last_user_message_at || session.last_message_at || session.updated_at || session.created_at)
            return (
              <Group className={`${styles.sessionListItem} ${isActive ? styles.sessionListItemActive : ''}`} gap={12} key={session.id} wrap="nowrap">
                <Box className={`${styles.sessionStateDot} ${styles[`sessionStateDot${state[0].toUpperCase()}${state.slice(1)}`]}`} />
                <Box
                  aria-current={isActive ? 'true' : undefined}
                  className={styles.sessionListButton}
                  component="button"
                  disabled={disabled}
                  type="button"
                  onClick={() => onSelectSession(session.id)}
                >
                  <Text className={styles.sessionListTitle}>{sessionTitle(session, defaultSessionTitle)}</Text>
                  <Group className={styles.sessionListMetaRow} gap={6} wrap="nowrap">
                    {spaceLabel ? <Text className={styles.sessionSpaceName}>{spaceLabel}</Text> : null}
                    {timeLabel ? <Text className={styles.sessionListSubMeta}>{timeLabel}</Text> : null}
                  </Group>
                </Box>
                <Menu position="bottom-end" shadow="md" withinPortal>
                  <Menu.Target>
                    <ActionIcon
                      aria-label={t('workbench.sessions.endSession')}
                      className={styles.sessionMoreButton}
                      disabled={disabled}
                      variant="subtle"
                    >
                      <IconDots size={18} stroke={1.8} />
                    </ActionIcon>
                  </Menu.Target>
                  <Menu.Dropdown>
                    <Menu.Item color="red" onClick={() => onDeleteSession(session.id)}>
                      {t('workbench.sessions.endSession')}
                    </Menu.Item>
                  </Menu.Dropdown>
                </Menu>
              </Group>
            )
          }) : (
            <Box className={styles.sessionListEmpty}>
              {t('workbench.sessions.noSessions')}
            </Box>
          )}
        </Stack>
      </ScrollArea>
    </Box>
  )
}

function SpaceComposerSelector({
  disabled,
  onSelectSpace,
  spaceId,
  spaces,
}) {
  const { t } = useTranslation()
  const currentSpaceName = spaceLabelForId(spaces, spaceId) || t('workbench.spaceSelector.defaultSpace')
  const hasSpaces = spaces.length > 0

  return (
    <Menu
      classNames={{ dropdown: styles.chatSpaceSelectorDropdown, item: styles.chatSpaceSelectorItem, label: styles.chatSpaceSelectorLabel }}
      disabled={disabled || !hasSpaces}
      position="top-start"
      shadow="md"
      width={240}
      withinPortal
    >
      <Menu.Target>
        <UnstyledButton
          aria-label={t('workbench.spaceSelector.label')}
          className={styles.chatSpaceSelectorTarget}
          disabled={disabled || !hasSpaces}
        >
          <Group gap={12} justify="center" wrap="nowrap">
            <Group className={styles.chatSpaceSelectorButton} gap={8} wrap="nowrap">
              <Text component="span" className={styles.chatSpaceSelectorPrefix}>{t('workbench.spaceSelector.workingIn')}</Text>
              <Text component="span" className={styles.chatSpaceSelectorButtonLabel}>{currentSpaceName}</Text>
              <IconChevronDown size={14} stroke={1.8} />
            </Group>
            <Text component="span" className={styles.chatSpaceSelectorSwitch}>{t('workbench.spaceSelector.switchSpace')}</Text>
          </Group>
        </UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>{t('workbench.spaceSelector.menuTitle')}</Menu.Label>
        {spaces.map((space) => {
          const optionId = spaceIdForOption(space)
          const label = space?.name || space?.title || optionId
          const selected = optionId === spaceId
          return (
            <Menu.Item
              className={selected ? styles.chatSpaceSelectorItemActive : ''}
              disabled={!optionId}
              key={optionId || label}
              leftSection={selected ? <IconCheck size={15} stroke={1.9} /> : <Box className="h-[15px] w-[15px]" />}
              onClick={() => {
                if (optionId && optionId !== spaceId) onSelectSpace(optionId)
              }}
            >
              <Text component="span" className="block truncate">{label}</Text>
            </Menu.Item>
          )
        })}
      </Menu.Dropdown>
    </Menu>
  )
}

function SessionContextBar({
  activeGoal,
  activeSession,
  disabled,
  onOpenSpace,
  responding,
  spaceName,
}) {
  const { t } = useTranslation()
  const status = responding || activeSession?.running || activeSession?.state === 'running'
    ? t('workbench.contextBar.statusRunning')
    : activeSession?.state === 'failed'
      ? t('workbench.contextBar.statusFailed')
      : t('workbench.contextBar.statusIdle')
  const goal = activeGoal?.objective || t('workbench.contextBar.noGoal')
  const goalStatus = activeGoal?.status
    ? t(`workbench.contextBar.goalStatus.${activeGoal.status}`, { defaultValue: activeGoal.status })
    : status
  const hasLinkedSpace = Boolean(spaceName && activeSession)
  const memoryLabel = activeSession?.memory_enabled === false
    ? t('space.memory.disabled')
    : t('space.memory.enabled')
  const approvalLabel = t(`space.approvalMode.${activeSession?.approval_mode || 'deny_all'}`, { defaultValue: activeSession?.approval_mode || 'deny_all' })
  const sandboxLabel = t(`space.sandbox.${activeSession?.sandbox || 'workspace_write'}`, { defaultValue: activeSession?.sandbox || 'workspace_write' })
  const cwd = activeSession?.workspace_path || ''

  return (
    <Group className={styles.sessionContextBar} justify="space-between" gap={12} wrap="nowrap">
      <Group className={styles.sessionContextMeta} gap={0} wrap="nowrap">
        <Group className={styles.sessionContextItem} gap={8} wrap="nowrap">
          <Box className={styles.sessionContextDot} />
          <Text component="span" className={styles.sessionContextLabel}>{t('workbench.contextBar.linkedSpace')}</Text>
          <Text component="span" className={styles.sessionContextValue}>{spaceName || t('workbench.contextBar.noSpace')}</Text>
        </Group>
        {hasLinkedSpace ? (
          <>
            <Group className={styles.sessionContextItem} gap={8} wrap="nowrap">
              <Box className={styles.sessionContextDot} />
              <Text component="span" className={styles.sessionContextLabel}>{t('workbench.contextBar.goal')}</Text>
              <Text component="span" className={styles.sessionContextValue}>{goal}</Text>
            </Group>
            <Group className={styles.sessionContextItem} gap={8} wrap="nowrap">
              <Box className={styles.sessionContextDot} />
              <Text component="span" className={styles.sessionContextLabel}>{t('workbench.contextBar.status')}</Text>
              <Text component="span" className={styles.sessionContextValue}>{goalStatus}</Text>
            </Group>
            <Group className={styles.sessionContextItem} gap={8} wrap="nowrap">
              <Box className={styles.sessionContextDot} />
              <Text component="span" className={styles.sessionContextLabel}>{t('space.info.memory')}</Text>
              <Text component="span" className={styles.sessionContextValue}>{memoryLabel}</Text>
            </Group>
          </>
        ) : null}
      </Group>

      <Group gap={10} wrap="nowrap">
        {hasLinkedSpace ? (
          <Menu position="bottom-end" width={360} shadow="md">
            <Menu.Target>
              <Button
                className={styles.sessionContextMoreButton}
                leftSection={<IconInfoCircle size={15} stroke={1.8} />}
                rightSection={<IconChevronDown size={14} stroke={1.8} />}
                variant="default"
              >
                {t('workbench.contextBar.more')}
              </Button>
            </Menu.Target>
            <Menu.Dropdown className={styles.sessionContextMenu}>
              <Box className={styles.sessionContextInfoRow}>
                <Text className={styles.sessionContextInfoLabel}>{t('space.info.approvalMode')}</Text>
                <Text className={styles.sessionContextInfoValue}>{approvalLabel}</Text>
              </Box>
              <Box className={styles.sessionContextInfoRow}>
                <Text className={styles.sessionContextInfoLabel}>{t('space.info.sandbox')}</Text>
                <Text className={styles.sessionContextInfoValue}>{sandboxLabel}</Text>
              </Box>
              <Box className={styles.sessionContextInfoRow}>
                <Text className={styles.sessionContextInfoLabel}>{t('space.info.codexCwd')}</Text>
                <Group className={styles.sessionContextCwdValue} gap={8} wrap="nowrap">
                  <Text className={styles.sessionContextInfoValue} title={cwd}>{cwd || t('space.info.unset')}</Text>
                  <ActionIcon
                    aria-label={t('workbench.contextBar.copyCwd')}
                    className={styles.sessionContextCopyButton}
                    disabled={!cwd}
                    size={26}
                    variant="subtle"
                    onClick={() => copyText(cwd)}
                  >
                    <IconCopy size={14} stroke={1.8} />
                  </ActionIcon>
                </Group>
              </Box>
              <Menu.Item
                className={styles.sessionContextMenuItem}
                disabled={disabled}
                rightSection={<IconArrowUpRight size={15} stroke={1.8} />}
                onClick={onOpenSpace}
              >
                {t('workbench.contextBar.openSpace')}
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        ) : null}
      </Group>
    </Group>
  )
}

function TokenUsage({ usage, meta = '' }) {
  const { t } = useTranslation()
  const last = usage?.last || null
  if (!last || typeof last !== 'object') return null

  const rows = [
    ['input', last.input_tokens],
    ['cached', last.cached_input_tokens],
    ['output', last.output_tokens],
    ['reasoning', last.reasoning_output_tokens],
    ['total', last.total_tokens],
  ].filter(([, value]) => Number.isFinite(value))

  if (!rows.length) return null

  const total = Number.isFinite(last.total_tokens) ? last.total_tokens.toLocaleString() : ''
  const estimatedCost = Number.isFinite(usage.costEstimate?.total_cost)
    ? `$${usage.costEstimate.total_cost.toFixed(4)}`
    : ''
  const timeCost = String(meta || '').replace(/^(Total|共)\s+/i, '').trim()
  const summaryParts = [
    timeCost ? `Time Cost: ${timeCost}` : '',
    total ? `${t('workbench.tokenUsage')}: ${total}` : '',
    estimatedCost ? `Est: ${estimatedCost}` : '',
  ].filter(Boolean)

  return (
    <details className={styles.chatUsage}>
      <summary className={styles.chatUsageSummary}>
        {summaryParts.join(' · ')}
      </summary>
      {usage.model ? <Box className={styles.chatUsageId}>model: {usage.model}</Box> : null}
      {usage.id ? <Box className={styles.chatUsageId}>id: {usage.id}</Box> : null}
      <Box component="dl" className={styles.chatUsageGrid}>
        {rows.map(([label, value]) => (
          <Box className={styles.chatUsageRow} key={label}>
            <Box component="dt" className={styles.chatUsageLabel}>{label}</Box>
            <Box component="dd" className={styles.chatUsageValue}>{value.toLocaleString()}</Box>
          </Box>
        ))}
      </Box>
    </details>
  )
}

function ChatBubble({ message, isUser, showUsage = true, usageMeta = '' }) {
  const isError = message.role === 'error'

  return (
    <Stack gap={5}>
      <Box className={`${styles.chatBubble} ${isUser ? styles.chatBubbleUser : styles.chatBubbleAssistant} ${isError ? 'border-red-300 bg-red-50 text-red-900' : ''}`}>
        <MarkdownContent content={message.content || '...'} />
        {!isUser && !isError && showUsage ? <TokenUsage usage={message.usage} meta={usageMeta} /> : null}
      </Box>
    </Stack>
  )
}

function ChatProgressRow({ isRunning, message }) {
  const [title, ...detailLines] = String(message.content || '...').split('\n')
  const details = detailLines.map((line) => line.trim()).filter(Boolean)
  const [primaryDetail, ...nestedDetails] = details
  const progressMeta = message.turnMeta || message.meta || ''
  const progressTitleText = (title || '...').trim()
  const progressTitle = progressMeta ? `${progressTitleText} (${progressMeta})` : progressTitleText
  const commandTitle = String(title || '').match(/^(Ran|Run|Failed|Declined)\s+(.+)$/)
  const isCommandProgress = Boolean(commandTitle)
  const dotClass = commandTitle?.[1] === 'Failed'
    ? styles.chatProgressDotFailed
    : commandTitle?.[1] === 'Ran'
      ? styles.chatProgressDotSuccess
      : styles.chatProgressDot

  return (
    <Box className={styles.chatProgressRow}>
      <Box className={`${styles.chatProgressText} ${isRunning ? 'workbench-progress-shimmer' : ''}`}>
        <Box className={styles.chatProgressTitle}>
          <span className={dotClass} />
          {commandTitle ? (
            <span className={styles.chatProgressCommandTitle}>
              <span>{commandTitle[1]}</span>
              <InlineCode className={styles.chatProgressCommand}>{commandTitle[2]}</InlineCode>
            </span>
          ) : (
            <MarkdownContent content={progressTitle || '...'} />
          )}
        </Box>
        {primaryDetail ? (
          <Box className={styles.chatProgressDetail}>
            <span className={styles.chatProgressBranch}>└</span>
            <Box className="min-w-0 flex-1">
              <MarkdownContent content={primaryDetail} />
            </Box>
          </Box>
        ) : null}
        {nestedDetails.map((detail, index) => (
          <Box className={isCommandProgress ? styles.chatProgressNestedDetail : styles.chatProgressDetail} key={`${message.id}-detail-${index}`}>
            <span className={styles.chatProgressBranch}>└</span>
            <Box className="min-w-0 flex-1">
              <MarkdownContent content={detail} />
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  )
}

export function ChatMessageGroup({ group, runningEventId }) {
  const isUser = group.role === 'user'
  const assistantMeta = group.messages.find((message) => message.turnMeta)?.turnMeta || group.messages.find((message) => message.meta)?.meta || ''
  const lastUsageMessage = !isUser
    ? [...group.messages].reverse().find((message) => message.role !== 'event' && message.role !== 'error')
    : null
  const lastUsageMessageId = lastUsageMessage?.id || ''
  const usageMeta = lastUsageMessage?.turnMeta || lastUsageMessage?.meta || assistantMeta

  return (
    <Group className={`${styles.chatMessage} ${isUser ? styles.chatMessageUser : ''}`} align="flex-start">
      {!isUser ? (
        <ThemeIcon className={styles.chatAvatar} variant="light">
          <IconSparkles size={18} stroke={1.8} />
        </ThemeIcon>
      ) : null}
      <Stack className={styles.chatBubbleStack} gap={8}>
        {group.messages.map((message) => (
          message.role === 'event'
            ? <ChatProgressRow isRunning={message.id === runningEventId} message={message} key={message.id} />
            : <ChatBubble isUser={isUser} message={message} showUsage={message.id === lastUsageMessageId} usageMeta={usageMeta} key={message.id} />
        ))}
      </Stack>
    </Group>
  )
}

export function ChatTypingIndicator() {
  return (
    <Group className={styles.chatMessage} align="flex-start">
      <ThemeIcon className={styles.chatAvatar} variant="light">
        <IconSparkles size={18} stroke={1.8} />
      </ThemeIcon>
      <Stack className={styles.chatBubbleStack} gap={8}>
        <Group className={styles.chatThinkingRow} align="center">
          <Box className={styles.chatThinkingDot} />
        </Group>
      </Stack>
    </Group>
  )
}

export default function WorkbenchView({ token, spaces = [], onUploadSource }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [addInputOpened, setAddInputOpened] = useState(false)
  const [draft, setDraft] = useState('')
  const [typingVisible, setTypingVisible] = useState(false)
  const viewportRef = useRef(null)
  const typingStartedAtRef = useRef(0)
  const {
    activeGoal,
    activeSession,
    activeSessionId,
    deleteSession,
    messages,
    responding,
    resetWorkbench,
    selectSession,
    selectSpace,
    sendMessage: sendHarnessMessage,
    sessions,
    spaceId,
    startSession,
  } = useHarnessWorkbench({
    token,
    initialSpaceId: spaces[0]?.id || DEFAULT_HARNESS_SPACE_ID,
  })
  const visibleMessages = useMemo(() => {
    if (!typingVisible) return messages
    const latestUserIndex = messages.findLastIndex?.((message) => message.role === 'user')
      ?? messages.map((message) => message.role).lastIndexOf('user')
    if (latestUserIndex < 0) return messages
    return messages.slice(0, latestUserIndex + 1)
  }, [messages, typingVisible])
  const messageGroups = useMemo(() => buildMessageGroups(visibleMessages), [visibleMessages])
  const runningEventId = useMemo(() => visibleMessages.findLast?.((message) => message.role === 'event' && message.status === 'running')?.id
    || [...visibleMessages].reverse().find((message) => message.role === 'event' && message.status === 'running')?.id
    || '', [visibleMessages])
  const activeSpaceName = useMemo(
    () => (activeSession ? spaceLabelForId(spaces, activeSession.space_id) : ''),
    [activeSession, spaces],
  )
  const shouldShowTyping = responding && messages[messages.length - 1]?.role === 'user'

  useEffect(() => {
    viewportRef.current?.scrollTo({ top: viewportRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, responding, typingVisible])

  useEffect(() => {
    let timeoutId
    if (shouldShowTyping) {
      typingStartedAtRef.current = Date.now()
      setTypingVisible(true)
      return undefined
    }

    if (!typingVisible) return undefined

    const elapsedMs = Date.now() - typingStartedAtRef.current
    const remainingMs = Math.max(0, 1000 - elapsedMs)
    timeoutId = window.setTimeout(() => {
      setTypingVisible(false)
    }, remainingMs)

    return () => window.clearTimeout(timeoutId)
  }, [shouldShowTyping, typingVisible])

  useEffect(() => {
    if (!spaces.length || spaceId !== DEFAULT_HARNESS_SPACE_ID) return
    selectSpace(spaces[0].id)
  }, [selectSpace, spaceId, spaces])

  async function sendMessage() {
    const content = draft.trim()
    if (!content || responding) return

    setDraft('')
    await sendHarnessMessage(content, { mode: 'stream' })
  }

  async function deleteActiveSession(sessionId) {
    if (!sessionId || responding) return
    await deleteSession(sessionId)
  }

  async function createSession() {
    if (responding) return
    setDraft('')
    resetWorkbench()
  }

  function openActiveSpace() {
    const targetSpaceId = activeSession?.space_id || spaceId
    if (targetSpaceId) navigate(`/spaces/${encodeURIComponent(targetSpaceId)}`)
  }

  const sessionModule = (
    <WorkbenchSessionModule
      activeSessionId={activeSessionId}
      disabled={responding}
      onDeleteSession={deleteActiveSession}
      onNewSession={createSession}
      onSelectSession={selectSession}
      sessions={sessions}
      spaces={spaces}
    />
  )

  return (
    <Box component="section" className={styles.chatWorkspace} aria-label={t('nav.workbench')}>
      <AddInputModal
        opened={addInputOpened}
        spaces={spaces}
        onClose={() => setAddInputOpened(false)}
        onSubmitFile={onUploadSource}
      />
      <Box className={styles.sessionRail}>{sessionModule}</Box>
      <Box className={styles.chatShell}>
        <SessionContextBar
          activeGoal={activeGoal}
          activeSession={activeSession}
          disabled={responding}
          onOpenSpace={openActiveSpace}
          responding={responding}
          spaceName={activeSpaceName}
        />
        <ScrollArea className={styles.chatScrollArea} viewportRef={viewportRef} type="auto">
          {messages.length === 0 ? (
            <Stack className={styles.chatEmpty} gap={24} align="center">
              <Text component="h1" className={styles.chatEmptyTitle}>{t('workbench.emptyReadyTitle')}</Text>
              <SpaceComposerSelector
                disabled={responding}
                onSelectSpace={selectSpace}
                spaceId={spaceId}
                spaces={spaces}
              />
              <AIChatComposer
                addLabel={t('workbench.addAttachment')}
                addTooltipPosition="top"
                className={styles.chatEmptyComposer}
                disabled={responding}
                placeholder={t('workbench.emptyInputPlaceholder')}
                sendLabel={t('workbench.send')}
                textareaLabel={t('workbench.composerLabel')}
                value={draft}
                onAddInput={onUploadSource ? () => setAddInputOpened(true) : null}
                onChange={(event) => setDraft(event.currentTarget.value)}
                onSubmit={sendMessage}
              />
            </Stack>
          ) : (
            <Stack className={styles.chatMessages} gap={18}>
              {messageGroups.map((group) => (
                <ChatMessageGroup group={group} key={group.id} runningEventId={runningEventId} />
              ))}
              {typingVisible ? <ChatTypingIndicator /> : null}
            </Stack>
          )}
        </ScrollArea>

        {messages.length > 0 ? (
          <Stack className={styles.chatComposerWrap} gap={10}>
            <AIChatComposer
              addLabel={t('workbench.addAttachment')}
              disabled={responding}
              placeholder={t('workbench.inputPlaceholder')}
              sendLabel={t('workbench.send')}
              textareaLabel={t('workbench.composerLabel')}
              value={draft}
              onAddInput={onUploadSource ? () => setAddInputOpened(true) : null}
              onChange={(event) => setDraft(event.currentTarget.value)}
              onSubmit={sendMessage}
            />
          </Stack>
        ) : null}
      </Box>
    </Box>
  )
}
