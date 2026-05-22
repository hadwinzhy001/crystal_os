import { useEffect, useMemo, useRef, useState } from 'react'
import { ActionIcon, Box, Button, Group, ScrollArea, Select, Stack, Text, Textarea, ThemeIcon } from '@mantine/core'
import { IconLoader2, IconRefresh, IconSend2, IconSparkles, IconUser } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { DEFAULT_HARNESS_SPACE_ID, useHarnessChat } from '../../entities/harness/useHarnessChat'
import { workspaceStyles as styles } from './workspaceStyles'

function buildMessageGroups(messages) {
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

function assistantLabelForSpace(spaces, spaceId, fallback) {
  const space = spaces.find((item) => item.id === spaceId)
  const name = space?.name || spaceId || fallback
  return name ? `${name} 助手` : fallback
}

function ChatBubble({ assistantName, message, isUser }) {
  const isError = message.role === 'error'
  const meta = isUser ? '' : [assistantName, message.meta].filter(Boolean).join(' · ')

  return (
    <Stack gap={5}>
      {meta ? <Text className={styles.chatAuthor}>{meta}</Text> : null}
      <Box className={`${styles.chatBubble} ${isUser ? styles.chatBubbleUser : styles.chatBubbleAssistant} ${isError ? 'border-red-300 bg-red-50 text-red-900' : ''}`}>
        {message.content || '...'}
      </Box>
    </Stack>
  )
}

function ChatMessageGroup({ assistantName, group }) {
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
    () => assistantLabelForSpace(spaces, spaceId, t('chat.assistantName')),
    [spaceId, spaces, t],
  )
  const showTyping = responding && (!messages.length || messages[messages.length - 1]?.role === 'user')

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
            <Stack className={styles.chatEmpty} gap={8} align="center">
              <ThemeIcon className={styles.chatEmptyIcon} variant="light">
                <IconSparkles size={24} stroke={1.8} />
              </ThemeIcon>
              <Text component="h1" className={styles.chatEmptyTitle}>{t('chat.emptyTitle')}</Text>
              <Text className={styles.chatEmptySubtitle}>{t('chat.emptySubtitle')}</Text>
            </Stack>
          ) : (
            <Stack className={styles.chatMessages} gap={18}>
              {messageGroups.map((group) => (
                <ChatMessageGroup assistantName={assistantName} group={group} key={group.id} />
              ))}
              {showTyping ? (
                <Group className={styles.chatMessage} align="flex-start">
                  <ThemeIcon className={styles.chatAvatar} variant="light">
                    <IconSparkles size={18} stroke={1.8} />
                  </ThemeIcon>
                  <Stack className={styles.chatBubbleStack} gap={5}>
                    <Text className={styles.chatAuthor}>{assistantName}</Text>
                    <Box className={`${styles.chatBubble} ${styles.chatBubbleAssistant}`}>
                      <span className={styles.chatTypingDot} />
                      <span className={styles.chatTypingDot} />
                      <span className={styles.chatTypingDot} />
                    </Box>
                  </Stack>
                </Group>
              ) : null}
            </Stack>
          )}
        </ScrollArea>

        <Stack className={styles.chatComposerWrap} gap={10}>
          <Group gap={8} wrap="wrap">
            <Select
              aria-label="Chat space"
              data={spaceOptions}
              disabled={responding}
              value={spaceId}
              onChange={(value) => {
                selectSpace(value || DEFAULT_HARNESS_SPACE_ID)
              }}
            />
            <Select
              aria-label="Harness session"
              clearable
              data={sessionOptions}
              disabled={responding}
              placeholder="New session"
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
              New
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
      </Box>
    </Box>
  )
}
