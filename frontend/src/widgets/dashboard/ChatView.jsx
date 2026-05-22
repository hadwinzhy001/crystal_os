import { useEffect, useMemo, useRef, useState } from 'react'
import { ActionIcon, Box, Button, Group, ScrollArea, Select, Stack, Text, Textarea, ThemeIcon } from '@mantine/core'
import { IconLoader2, IconRefresh, IconSend2, IconSparkles, IconUser } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { DEFAULT_CODEX_SPACE_ID, useCodexChat } from '../../entities/codex/useCodexChat'
import { workspaceStyles as styles } from './workspaceStyles'

function ChatMessage({ message }) {
  const { t } = useTranslation()
  const isUser = message.role === 'user'
  const isEvent = message.role === 'event'
  const isError = message.role === 'error'

  return (
    <Group className={`${styles.chatMessage} ${isUser ? styles.chatMessageUser : ''}`} align="flex-start">
      {!isUser ? (
        <ThemeIcon className={styles.chatAvatar} variant="light">
          {isEvent ? <IconLoader2 size={18} stroke={1.8} /> : <IconSparkles size={18} stroke={1.8} />}
        </ThemeIcon>
      ) : null}
      <Stack className={styles.chatBubbleStack} gap={5}>
        <Text className={styles.chatAuthor}>
          {isUser ? t('chat.userName') : isEvent ? 'Codex event' : t('chat.assistantName')}
          {message.meta ? ` · ${message.meta}` : ''}
        </Text>
        <Box className={`${styles.chatBubble} ${isUser ? styles.chatBubbleUser : styles.chatBubbleAssistant} ${isError ? 'border-red-300 bg-red-50 text-red-900' : ''}`}>
          {message.content || '...'}
        </Box>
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
    sendMessage: sendCodexMessage,
    sessions,
    spaceId,
  } = useCodexChat({
    token,
    initialSpaceId: spaces[0]?.id || DEFAULT_CODEX_SPACE_ID,
  })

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
    if (!spaces.length || spaceId !== DEFAULT_CODEX_SPACE_ID) return
    selectSpace(spaces[0].id)
  }, [selectSpace, spaceId, spaces])

  async function sendMessage() {
    const content = draft.trim()
    if (!content || responding) return

    setDraft('')
    await sendCodexMessage(content, { mode: 'stream' })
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
              {messages.map((message) => (
                <ChatMessage message={message} key={message.id} />
              ))}
              {responding ? (
                <Group className={styles.chatMessage} align="flex-start">
                  <ThemeIcon className={styles.chatAvatar} variant="light">
                    <IconSparkles size={18} stroke={1.8} />
                  </ThemeIcon>
                  <Stack className={styles.chatBubbleStack} gap={5}>
                    <Text className={styles.chatAuthor}>{t('chat.assistantName')}</Text>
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
                selectSpace(value || DEFAULT_CODEX_SPACE_ID)
              }}
            />
            <Select
              aria-label="Codex session"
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
