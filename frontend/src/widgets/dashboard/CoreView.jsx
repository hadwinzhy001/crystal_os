import { Badge, Box, Group, Paper, Progress, SimpleGrid, Stack, Text, ThemeIcon, Title } from '@mantine/core'
import { IconCpu2, IconPackage, IconSparkles } from '@tabler/icons-react'
import { coreTaskCards } from './dashboardMockData'
import styles from './Workspace.module.css'

const statusLabel = {
  packaging: 'Packaging',
  queued: 'Queued',
  review: 'Needs Review',
  running: 'Running',
}

const statusTone = {
  packaging: 'blue',
  queued: 'gray',
  review: 'yellow',
  running: 'green',
}

function CoreTaskCard({ task }) {
  return (
    <Paper component="article" className={styles.coreCard}>
      <Stack gap={14}>
        <Group className={styles.coreCardHeader}>
          <ThemeIcon className={styles.coreCardIcon} variant="light">
            {task.status === 'packaging' ? <IconPackage size={20} stroke={1.8} /> : <IconSparkles size={20} stroke={1.8} />}
          </ThemeIcon>
          <Badge color={statusTone[task.status]} variant="light">{statusLabel[task.status]}</Badge>
        </Group>

        <Stack gap={5}>
          <Text className={styles.coreTaskType}>{task.type}</Text>
          <Title order={3} className={styles.coreTaskTitle}>{task.title}</Title>
          <Text className={styles.coreTaskSummary}>{task.summary}</Text>
        </Stack>

        <Stack gap={8}>
          <Group className={styles.coreMetaRow}>
            <Text>{task.actor}</Text>
            <Text>{task.eta}</Text>
          </Group>
          <Progress value={task.progress} radius="xl" size="sm" />
          <Group className={styles.coreMetaRow}>
            <Text>{task.source}</Text>
            <Text>{task.progress}%</Text>
          </Group>
        </Stack>
      </Stack>
    </Paper>
  )
}

export default function CoreView() {
  return (
    <Box component="section" className={styles.coreWorkspace} aria-label="Core">
      <Stack gap={18}>
        <Group className={styles.coreHero}>
          <ThemeIcon className={styles.coreHeroIcon} variant="light">
            <IconCpu2 size={28} stroke={1.8} />
          </ThemeIcon>
          <Stack gap={4}>
            <Title order={2} className={styles.coreTitle}>Task</Title>
            <Text className={styles.coreSubtitle}>Agent 和 Agent Team 的执行状态、产物生成与打包任务。</Text>
          </Stack>
        </Group>

        <SimpleGrid cols={{ base: 1, md: 2, xl: 3 }} spacing={14}>
          {coreTaskCards.map((task) => <CoreTaskCard task={task} key={task.id} />)}
        </SimpleGrid>
      </Stack>
    </Box>
  )
}
