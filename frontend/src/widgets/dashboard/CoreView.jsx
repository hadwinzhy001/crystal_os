import { Badge, Box, Group, Progress, SimpleGrid, Stack, Text, ThemeIcon, Title } from '@mantine/core'
import { IconCpu2, IconPackage, IconSparkles } from '@tabler/icons-react'
import AppCard from '../../shared/ui/AppCard'
import { coreTaskCards } from './dashboardMockData'
import { workspaceStyles as styles } from './workspaceStyles'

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
    <AppCard
      className="min-h-[252px]"
      leftSection={(
          <ThemeIcon className={styles.coreCardIcon} variant="light">
            {task.status === 'packaging' ? <IconPackage size={20} stroke={1.8} /> : <IconSparkles size={20} stroke={1.8} />}
          </ThemeIcon>
      )}
      rightSection={<Badge color={statusTone[task.status]} variant="light">{statusLabel[task.status]}</Badge>}
      title={task.title}
    >
      <Stack className="h-full p-4" gap={14}>

        <Stack gap={5}>
          <Text className={styles.coreTaskType}>{task.type}</Text>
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
    </AppCard>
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
