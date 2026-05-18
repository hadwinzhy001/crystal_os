import { useEffect, useRef, useState } from 'react'
import { ActionIcon, Box, Group, ScrollArea, Stack, Text, Textarea, ThemeIcon } from '@mantine/core'
import { IconSend2, IconSparkles, IconUser } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { workspaceStyles as styles } from './workspaceStyles'

function ChatMessage({ message }) {
  const { t } = useTranslation()
  const isUser = message.role === 'user'

  return (
    <Group className={`${styles.chatMessage} ${isUser ? styles.chatMessageUser : ''}`} align="flex-start">
      {!isUser ? (
        <ThemeIcon className={styles.chatAvatar} variant="light">
          <IconSparkles size={18} stroke={1.8} />
        </ThemeIcon>
      ) : null}
      <Stack className={styles.chatBubbleStack} gap={5}>
        <Text className={styles.chatAuthor}>{isUser ? t('chat.userName') : t('chat.assistantName')}</Text>
        <Box className={`${styles.chatBubble} ${isUser ? styles.chatBubbleUser : styles.chatBubbleAssistant}`}>
          {message.content}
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

export default function ChatView() {
  const { t } = useTranslation()
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [responding, setResponding] = useState(false)
  const viewportRef = useRef(null)

  useEffect(() => {
    viewportRef.current?.scrollTo({ top: viewportRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, responding])

  function sendMessage() {
    const content = draft.trim()
    if (!content || responding) return

    const userMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content,
    }
    setMessages((current) => [...current, userMessage])
    setDraft('')
    setResponding(true)

    window.setTimeout(() => {
      setMessages((current) => [
        ...current,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: t('chat.placeholderReply'),
        },
      ])
      setResponding(false)
    }, 550)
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

        <Box className={styles.chatComposerWrap}>
          <Group className={styles.chatComposer} align="flex-end">
            <Textarea
              aria-label={t('chat.composerLabel')}
              autosize
              className="min-w-0 flex-1"
              classNames={{ input: styles.chatInput }}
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
        </Box>
      </Box>
    </Box>
  )
}
