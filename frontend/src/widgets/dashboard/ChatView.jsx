import { useEffect, useMemo, useRef, useState } from 'react'
import { ActionIcon, Box, Button, Group, ScrollArea, Select, Stack, Text, Textarea, ThemeIcon, Tooltip } from '@mantine/core'
import { IconLoader2, IconPlus, IconRefresh, IconSend2, IconSparkles, IconUser } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { DEFAULT_HARNESS_SPACE_ID, useHarnessChat } from '../../entities/harness/useHarnessChat'
import MarkdownContent from '../../shared/ui/MarkdownContent'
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

function ChatBubble({ assistantName, message, isUser }) {
  const isError = message.role === 'error'

  return (
    <Stack gap={5}>
      {!isUser ? <Text className={styles.chatAuthor}>{assistantName}</Text> : null}
      <Box className={`${styles.chatBubble} ${isUser ? styles.chatBubbleUser : styles.chatBubbleAssistant} ${isError ? 'border-red-300 bg-red-50 text-red-900' : ''}`}>
        <MarkdownContent content={message.content || '...'} />
      </Box>
      {!isUser && message.meta ? <Text className={`${styles.chatAuthor} opacity-80`}>{message.meta}</Text> : null}
    </Stack>
  )
}

export function ChatMessageGroup({ assistantName, group }) {
  const isUser = group.role === 'user'
  const hasAssistantMessage = group.messages.some((message) => message.role === 'assistant')

  return (
    <Group className={`${styles.chatMessage} ${isUser ? styles.chatMessageUser : ''}`} align="flex-start">
      {!isUser ? (
        <ThemeIcon className={styles.chatAvatar} variant="light">
          {hasAssistantMessage ? <IconSparkles size={18} stroke={1.8} /> : <IconLoader2 size={18} stroke={1.8} />}
        </ThemeIcon>
      ) : null}
      <Stack className={styles.chatBubbleStack} gap={8}>
        {group.messages.map((message) => (
          <ChatBubble assistantName={assistantName} isUser={isUser} message={message} key={message.id} />
        ))}
      </Stack>
      {isUser ? (
        <ThemeIcon className={styles.chatAvatarUser} variant="light">
          <IconUser size={18} stroke={1.8} />
        </ThemeIcon>
      ) : null}
    </Group>
  )
}

export function ChatTypingIndicator({ assistantName, label }) {
  return (
    <Group className={styles.chatMessage} align="flex-start">
      <ThemeIcon className={styles.chatAvatar} variant="light">
        <IconSparkles size={18} stroke={1.8} />
      </ThemeIcon>
      <Stack className={styles.chatBubbleStack} gap={5}>
        <Text className={styles.chatAuthor}>{assistantName}</Text>
        <Box className={`${styles.chatBubble} ${styles.chatBubbleAssistant}`}>
          <span className="mr-2 text-dashboard-muted">{label}</span>
          <span className={styles.chatTypingDot} />
          <span className={styles.chatTypingDot} />
          <span className={styles.chatTypingDot} />
        </Box>
      </Stack>
    </Group>
  )
}

export default function ChatView({ token, spaces = [] }) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState('')
  const viewportRef = useRef(null)
  const {
    activeSessionId,
    messages,
    resetChat,
    responding,
    selectSession,
    selectSpace,
    sendMessage: sendHarnessMessage,
    sessions,
    spaceId,
  } = useHarnessChat({
    token,
    initialSpaceId: spaces[0]?.id || DEFAULT_HARNESS_SPACE_ID,
  })
  const messageGroups = useMemo(() => buildMessageGroups(messages), [messages])
  const assistantName = useMemo(
    () => assistantLabelForSpace(spaces, spaceId, t('chat.assistantName'), (name) => t('chat.spaceAssistantName', { name })),
    [spaceId, spaces, t],
  )
  const showTyping = responding && messages[messages.length - 1]?.role !== 'event'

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
  }, [messages, responding])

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
    <Box component="section" className={styles.chatWorkspace} aria-label={t('nav.newChat')}>
      <Box className={styles.chatShell}>
        <ScrollArea className={styles.chatScrollArea} viewportRef={viewportRef} type="never">
          {messages.length === 0 ? (
            <Stack className={styles.chatEmpty} gap={24} align="center">
              <Text component="h1" className={styles.chatEmptyTitle}>{t('chat.emptyReadyTitle')}</Text>
              <Group className={styles.chatEmptyComposer} align="center">
                <Tooltip
                  label={t('chat.addAttachment')}
                  color="dark"
                  position="bottom"
                  classNames={{ tooltip: styles.chatEmptyAddTooltip }}
                  offset={6}
                  arrowSize={6}
                  withArrow
                >
                  <ActionIcon
                    aria-label={t('chat.addAttachment')}
                    className={styles.chatEmptyAddButton}
                    disabled={responding}
                    variant="subtle"
                  >
                    <IconPlus size={22} stroke={1.8} />
                  </ActionIcon>
                </Tooltip>
                <Textarea
                  aria-label={t('chat.composerLabel')}
                  autosize
                  className="min-w-0 flex-1"
                  classNames={{ input: styles.chatEmptyInput }}
                  disabled={responding}
                  maxRows={5}
                  minRows={1}
                  placeholder={t('chat.emptyInputPlaceholder')}
                  value={draft}
                  onChange={(event) => setDraft(event.currentTarget.value)}
                  onKeyDown={handleKeyDown}
                />
                <ActionIcon
                  aria-label={t('chat.send')}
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
                <ChatMessageGroup assistantName={assistantName} group={group} key={group.id} />
              ))}
              {showTyping ? <ChatTypingIndicator assistantName={assistantName} label={t('chat.processing')} /> : null}
            </Stack>
          )}
        </ScrollArea>

        {messages.length > 0 ? (
          <Stack className={styles.chatComposerWrap} gap={10}>
            <Group gap={8} wrap="wrap">
              <Select
                aria-label={t('chat.spaceLabel')}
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
                aria-label={t('chat.sessionLabel')}
                placeholder={t('chat.newSession')}
                value={activeSessionId || null}
                onChange={(value) => {
                  selectSession(value || '')
                }}
              />
              <Button
                leftSection={<IconRefresh size={16} stroke={1.8} />}
                variant="light"
                disabled={responding}
                onClick={resetChat}
              >
                {t('chat.newChat')}
              </Button>
            </Group>
            <Group className={styles.chatComposer} align="flex-end">
              <Textarea
                aria-label={t('chat.composerLabel')}
                autosize
                className="min-w-0 flex-1"
                classNames={{ input: styles.chatInput }}
                disabled={responding}
                maxRows={6}
                minRows={1}
                placeholder={t('chat.inputPlaceholder')}
                value={draft}
                onChange={(event) => setDraft(event.currentTarget.value)}
                onKeyDown={handleKeyDown}
              />
              <ActionIcon
                aria-label={t('chat.send')}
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
