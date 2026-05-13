import { Button, Group, Paper, Stack, Text, ThemeIcon, UnstyledButton } from '@mantine/core'
import { IconChevronDown, IconChevronRight, IconFileText } from '@tabler/icons-react'
import { AppSkeleton, AppSkeletonBlock } from '../../components/ui/AppSkeleton'
import { taskGroups } from './dashboardMockData'
import styles from './RightTaskPanel.module.css'

function TaskItem({ task }) {
  return (
    <UnstyledButton className={styles.taskItem}>
      <ThemeIcon className={styles.taskIcon} variant="light">
        <IconFileText size={16} stroke={1.8} />
      </ThemeIcon>
      <Stack className={styles.taskCopy} gap={2}>
        <Text className={styles.taskTitle}>{task.title}</Text>
        <Text className={styles.taskSource}>{task.source}</Text>
      </Stack>
      <Text className={styles.taskTime}>{task.time}</Text>
    </UnstyledButton>
  )
}

function TaskGroup({ group }) {
  return (
    <Stack component="section" className={styles.group} gap={0}>
      <Group className={styles.groupHeader}>
        <ThemeIcon className={`${styles.dot} ${styles[group.tone]}`} variant="filled" />
        <Text className={styles.groupTitle}>{group.label}</Text>
        <Text className={styles.groupCount}>{group.count}</Text>
      </Group>
      <Stack className={styles.taskList}>
        {group.tasks.map((task) => <TaskItem task={task} key={task.id} />)}
      </Stack>
      <Button className={styles.groupFooter} variant="subtle" rightSection={<IconChevronRight size={14} stroke={1.8} />}>
        查看全部 ({group.count})
      </Button>
    </Stack>
  )
}

function TaskPanelLoading() {
  return (
    <Stack className={styles.loadingList} aria-hidden="true">
      {/* 对应 tmp/prd/dashboard/05-right-task-panel.md，loading 骨架保持与真实任务分组相同的层级，减少高度跳动。 */}
      {Array.from({ length: 4 }).map((_, index) => (
        <Stack component="section" className={styles.loadingGroup} key={index}>
          <AppSkeleton className={styles.loadingHeader} variant="line" />
          <AppSkeletonBlock rows={3} />
        </Stack>
      ))}
    </Stack>
  )
}

export default function RightTaskPanel({ loading = false }) {
  // TODO: 对应 tmp/prd/dashboard/05-right-task-panel.md 的“待我处理 (15)”，接入任务接口后由分组数据汇总。
  const pendingTaskCount = 15

  return (
    <Paper component="aside" className={styles.panel}>
      <Group className={styles.header}>
        <Text component="h2" className={styles.headerTitle}>
          待我处理 <Text component="span" className={styles.headerCount}>({pendingTaskCount})</Text>
        </Text>
        <Button className={styles.filterButton} variant="subtle" rightSection={<IconChevronDown size={14} stroke={1.8} />}>
          全部
        </Button>
      </Group>
      {loading ? (
        <TaskPanelLoading />
      ) : (
        <Stack className={styles.groupList}>
          {/* TODO: 对应 tmp/prd/dashboard/06-implementation-plan.md 的“不实现任务详情抽屉”，后续路由可用后再打开详情。 */}
          {taskGroups.map((group) => <TaskGroup group={group} key={group.id} />)}
        </Stack>
      )}
    </Paper>
  )
}
