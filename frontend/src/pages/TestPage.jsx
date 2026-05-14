import { Button, Group, Paper, SimpleGrid, Stack, Text, Title } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconAlertTriangle, IconCheck, IconInfoCircle, IconLoader2, IconX } from '@tabler/icons-react'
import styles from './TestPage.module.css'

function showLoadingNotification() {
  const id = 'test-loading-notification'

  notifications.show({
    id,
    loading: true,
    title: '正在保存',
    message: '模拟一个会被更新的异步通知。',
    autoClose: false,
    withCloseButton: false,
  })

  window.setTimeout(() => {
    notifications.update({
      id,
      color: 'green',
      icon: <IconCheck size={18} />,
      loading: false,
      title: '保存完成',
      message: 'loading toast 已更新为成功状态。',
      autoClose: 2500,
      withCloseButton: true,
    })
  }, 1400)
}

const notificationCases = [
  {
    label: 'Success',
    description: '绿色成功提示',
    action: () => notifications.show({
      color: 'green',
      icon: <IconCheck size={18} />,
      title: 'Space 已创建',
      message: '新的项目空间已经出现在左侧 Sidebar。',
    }),
  },
  {
    label: 'Error',
    description: '红色错误提示',
    action: () => notifications.show({
      color: 'red',
      icon: <IconX size={18} />,
      title: 'Space 加载失败',
      message: '请稍后重试，或检查后端服务是否可用。',
    }),
  },
  {
    label: 'Warning',
    description: '黄色警告提示',
    action: () => notifications.show({
      color: 'yellow',
      icon: <IconAlertTriangle size={18} />,
      title: '登录即将过期',
      message: '为了继续使用工作区，请尽快刷新会话。',
    }),
  },
  {
    label: 'Info',
    description: '蓝色信息提示',
    action: () => notifications.show({
      color: 'blue',
      icon: <IconInfoCircle size={18} />,
      title: '后台同步中',
      message: '系统正在同步 Space 列表。',
    }),
  },
  {
    label: 'Loading Update',
    description: 'loading 后自动更新',
    action: showLoadingNotification,
  },
  {
    label: 'Persistent',
    description: '需要手动关闭',
    action: () => notifications.show({
      color: 'gray',
      icon: <IconLoader2 size={18} />,
      title: '持久通知',
      message: '这个 toast 不会自动关闭，用来测试手动关闭按钮。',
      autoClose: false,
    }),
  },
  {
    label: 'Long Copy',
    description: '长文案换行测试',
    action: () => notifications.show({
      color: 'grape',
      title: '较长的通知标题用于测试容器宽度和换行',
      message: '这是一段更长的通知内容，用来检查 toast 在复杂文案下是否仍然易读，并且不会遮挡页面上的关键操作。',
    }),
  },
  {
    label: 'Clean All',
    description: '清空当前通知',
    action: () => notifications.clean(),
  },
]

export default function TestPage() {
  return (
    <main className={styles.page}>
      <Stack className={styles.content} gap={24}>
        <Stack gap={6}>
          <Title className={styles.title}>Notification Test</Title>
          <Text className={styles.subtitle}>用于测试 Mantine notification 的颜色、状态、关闭和更新效果。</Text>
        </Stack>

        <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }} spacing={14}>
          {notificationCases.map((item) => (
            <Paper className={styles.caseCard} key={item.label}>
              <Stack gap={10}>
                <Stack gap={2}>
                  <Text className={styles.caseTitle}>{item.label}</Text>
                  <Text className={styles.caseDescription}>{item.description}</Text>
                </Stack>
                <Button className={styles.caseButton} variant="light" onClick={item.action}>
                  Trigger
                </Button>
              </Stack>
            </Paper>
          ))}
        </SimpleGrid>

        <Group className={styles.footer}>
          <Button component="a" href="/" variant="subtle">Back to App</Button>
          <Button variant="subtle" color="red" onClick={() => notifications.cleanQueue()}>Clear Queue</Button>
        </Group>
      </Stack>
    </main>
  )
}
