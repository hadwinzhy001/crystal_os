import { useEffect, useMemo, useRef, useState } from 'react'
import { ActionIcon, Box, Button, Group, ScrollArea, Select, Stack, Text, Textarea, ThemeIcon, Tooltip } from '@mantine/core'
import { IconPlus, IconRefresh, IconSend2, IconSparkles } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { DEFAULT_HARNESS_SPACE_ID, useHarnessWorkbench } from '../../entities/harness/useHarnessWorkbench'
import MarkdownContent, { InlineCode } from '../../shared/ui/MarkdownContent'
import { AddInputModal } from './SourcesView'
import { workspaceStyles as styles } from './workspaceStyles'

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

function assistantLabelForSpace(spaces, spaceId, fallback, formatSpaceAssistant) {
  const space = spaces.find((item) => item.id === spaceId)
  const name = space?.name || spaceId || fallback
  return name ? formatSpaceAssistant(name) : fallback
}

function TokenUsage({ usage }) {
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
  const estimatedCurrency = usage.costEstimate?.currency || ''
  const estimatedCostLabel = estimatedCost ? t('workbench.estimatedCost', { amount: estimatedCost }) : ''
  const estimatedCostSummary = estimatedCost
    ? t('workbench.estimatedCost', { amount: [estimatedCost, estimatedCurrency].filter(Boolean).join(' ') })
    : ''

  return (
    <details className={styles.chatUsage}>
      <summary className={styles.chatUsageSummary}>
        {[t('workbench.tokenUsage'), total, estimatedCostSummary || estimatedCostLabel].filter(Boolean).join(' · ')}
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

function ChatBubble({ assistantName, message, isUser, showUsage = true }) {
  const isError = message.role === 'error'

  return (
    <Stack gap={5}>
      <Box className={`${styles.chatBubble} ${isUser ? styles.chatBubbleUser : styles.chatBubbleAssistant} ${isError ? 'border-red-300 bg-red-50 text-red-900' : ''}`}>
        <MarkdownContent content={message.content || '...'} />
        {!isUser && !isError && showUsage ? <TokenUsage usage={message.usage} /> : null}
      </Box>
    </Stack>
  )
}

function ChatProgressRow({ isRunning, message }) {
  const [title, ...detailLines] = String(message.content || '...').split('\n')
  const details = detailLines.map((line) => line.trim()).filter(Boolean)
  const [primaryDetail, ...nestedDetails] = details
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
            <MarkdownContent content={title || '...'} />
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

export function ChatMessageGroup({ assistantName, group, runningEventId }) {
  const isUser = group.role === 'user'
  const assistantMeta = group.messages.find((message) => message.turnMeta)?.turnMeta || group.messages.find((message) => message.meta)?.meta || ''
  const lastUsageMessageId = !isUser
    ? [...group.messages].reverse().find((message) => message.role !== 'event' && message.role !== 'error')?.id
    : ''

  return (
    <Group className={`${styles.chatMessage} ${isUser ? styles.chatMessageUser : ''}`} align="flex-start">
      {!isUser ? (
        <ThemeIcon className={styles.chatAvatar} variant="light">
          <IconSparkles size={18} stroke={1.8} />
        </ThemeIcon>
      ) : null}
      <Stack className={styles.chatBubbleStack} gap={8}>
        {!isUser ? (
          <Group className={styles.chatAuthorLine} gap={8}>
            <Text className={styles.chatAuthor}>{assistantName}</Text>
            {assistantMeta ? <Text className={styles.chatMeta}>{assistantMeta}</Text> : null}
          </Group>
        ) : null}
        {group.messages.map((message) => (
          message.role === 'event'
            ? <ChatProgressRow isRunning={message.id === runningEventId} message={message} key={message.id} />
            : <ChatBubble assistantName={assistantName} isUser={isUser} message={message} showUsage={message.id === lastUsageMessageId} key={message.id} />
        ))}
      </Stack>
    </Group>
  )
}

export function ChatTypingIndicator({ assistantName }) {
  return (
    <Group className={styles.chatMessage} align="flex-start">
      <ThemeIcon className={styles.chatAvatar} variant="light">
        <IconSparkles size={18} stroke={1.8} />
      </ThemeIcon>
      <Stack className={styles.chatBubbleStack} gap={8}>
        <Group className={styles.chatAuthorLine} gap={8}>
          <Text className={styles.chatAuthor}>{assistantName}</Text>
        </Group>
        <Group className={styles.chatThinkingRow} align="center">
          <Box className={styles.chatThinkingDot} />
        </Group>
      </Stack>
    </Group>
  )
}

export default function WorkbenchView({ token, spaces = [], onUploadSource }) {
  const { t } = useTranslation()
  const [addInputOpened, setAddInputOpened] = useState(false)
  const [draft, setDraft] = useState('')
  const [typingVisible, setTypingVisible] = useState(false)
  const viewportRef = useRef(null)
  const typingStartedAtRef = useRef(0)
  const {
    activeSessionId,
    messages,
    resetWorkbench,
    responding,
    selectSession,
    selectSpace,
    sendMessage: sendHarnessMessage,
    sessions,
    spaceId,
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
  const assistantName = useMemo(
    () => assistantLabelForSpace(spaces, spaceId, t('workbench.assistantName'), (name) => t('workbench.spaceAssistantName', { name })),
    [spaceId, spaces, t],
  )
  const shouldShowTyping = responding && messages[messages.length - 1]?.role === 'user'

  const spaceOptions = useMemo(() => {
    const options = spaces.map((space) => ({ value: space.id, label: space.name || space.id }))
    if (!options.some((option) => option.value === spaceId)) {
      options.unshift({ value: spaceId, label: spaceId })
    }
    return options
  }, [spaceId, spaces])

  const sessionOptions = useMemo(() => sessions.map((session) => ({
    value: session.id,
    label: session.title || session.id,
  })), [sessions])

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

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      sendMessage()
    }
  }

  return (
    <Box component="section" className={styles.chatWorkspace} aria-label={t('nav.workbench')}>
      <AddInputModal
        opened={addInputOpened}
        spaces={spaces}
        onClose={() => setAddInputOpened(false)}
        onSubmitFile={onUploadSource}
      />
      <Box className={styles.chatShell}>
        <ScrollArea className={styles.chatScrollArea} viewportRef={viewportRef} type="never">
          {messages.length === 0 ? (
            <Stack className={styles.chatEmpty} gap={24} align="center">
              <Text component="h1" className={styles.chatEmptyTitle}>{t('workbench.emptyReadyTitle')}</Text>
              <Group className={styles.chatEmptyComposer} align="center">
                <Tooltip
                  label={t('workbench.addAttachment')}
                  color="dark"
                  position="bottom"
                  classNames={{ tooltip: styles.chatEmptyAddTooltip }}
                  offset={6}
                  arrowSize={6}
                  withArrow
                >
                  <ActionIcon
                    aria-label={t('workbench.addAttachment')}
                    className={styles.chatEmptyAddButton}
                    disabled={responding || !onUploadSource}
                    variant="subtle"
                    onClick={() => setAddInputOpened(true)}
                  >
                    <IconPlus size={22} stroke={1.8} />
                  </ActionIcon>
                </Tooltip>
                <Textarea
                  aria-label={t('workbench.composerLabel')}
                  autosize
                  className="min-w-0 flex-1"
                  classNames={{ input: styles.chatEmptyInput }}
                  disabled={responding}
                  maxRows={5}
                  minRows={1}
                  placeholder={t('workbench.emptyInputPlaceholder')}
                  value={draft}
                  onChange={(event) => setDraft(event.currentTarget.value)}
                  onKeyDown={handleKeyDown}
                />
                <ActionIcon
                  aria-label={t('workbench.send')}
                  className={styles.chatEmptySendButton}
                  disabled={!draft.trim() || responding}
                  onClick={sendMessage}
                >
                  <IconSend2 size={18} stroke={1.9} />
                </ActionIcon>
              </Group>
            </Stack>
          ) : (
            <Stack className={styles.chatMessages} gap={18}>
              {messageGroups.map((group) => (
                <ChatMessageGroup assistantName={assistantName} group={group} key={group.id} runningEventId={runningEventId} />
              ))}
              {typingVisible ? <ChatTypingIndicator assistantName={assistantName} /> : null}
            </Stack>
          )}
        </ScrollArea>

        {messages.length > 0 ? (
          <Stack className={styles.chatComposerWrap} gap={10}>
            <Group gap={8} wrap="wrap">
              <Select
                aria-label={t('workbench.spaceLabel')}
                data={spaceOptions}
                disabled={responding}
                value={spaceId}
                onChange={(value) => {
                  selectSpace(value || DEFAULT_HARNESS_SPACE_ID)
                }}
              />
              <Select
                clearable
                data={sessionOptions}
                disabled={responding}
                aria-label={t('workbench.sessionLabel')}
                placeholder={t('workbench.newSession')}
                value={activeSessionId || null}
                onChange={(value) => {
                  selectSession(value || '')
                }}
              />
              <Button
                leftSection={<IconRefresh size={16} stroke={1.8} />}
                variant="light"
                disabled={responding}
                onClick={resetWorkbench}
              >
                {t('workbench.newWorkbench')}
              </Button>
            </Group>
            <Group className={styles.chatComposer} align="flex-end">
              <Tooltip
                label={t('workbench.addAttachment')}
                color="dark"
                position="top"
                classNames={{ tooltip: styles.chatEmptyAddTooltip }}
                offset={6}
                arrowSize={6}
                withArrow
              >
                <ActionIcon
                  aria-label={t('workbench.addAttachment')}
                  className={styles.chatAddButton}
                  disabled={responding || !onUploadSource}
                  variant="subtle"
                  onClick={() => setAddInputOpened(true)}
                >
                  <IconPlus size={22} stroke={1.8} />
                </ActionIcon>
              </Tooltip>
              <Textarea
                aria-label={t('workbench.composerLabel')}
                autosize
                className="min-w-0 flex-1"
                classNames={{ input: styles.chatInput }}
                disabled={responding}
                maxRows={6}
                minRows={1}
                placeholder={t('workbench.inputPlaceholder')}
                value={draft}
                onChange={(event) => setDraft(event.currentTarget.value)}
                onKeyDown={handleKeyDown}
              />
              <ActionIcon
                aria-label={t('workbench.send')}
                className={styles.chatSendButton}
                disabled={!draft.trim() || responding}
                onClick={sendMessage}
              >
                <IconSend2 size={18} stroke={1.9} />
              </ActionIcon>
            </Group>
          </Stack>
        ) : null}
      </Box>
    </Box>
  )
}
