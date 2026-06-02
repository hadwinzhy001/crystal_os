import { Badge, Box, Group, Progress, SimpleGrid, Stack, Text, ThemeIcon, Title } from '@mantine/core'
import { IconCpu2, IconPackage, IconSparkles } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import AppCard from '../../shared/ui/AppCard'
import { coreTaskCards } from '../workspace/demoData'
import { workspaceStyles as styles } from '../workspace/workspaceStyles'

const statusTone = {
  packaging: 'blue',
  queued: 'gray',
  review: 'yellow',
  running: 'green',
}

function CoreTaskCard({ task }) {
  const { t } = useTranslation()

  return (
    <AppCard
      className="min-h-[252px]"
      leftSection={(
          <ThemeIcon className={styles.coreCardIcon} variant="light">
            {task.status === 'packaging' ? <IconPackage size={20} stroke={1.8} /> : <IconSparkles size={20} stroke={1.8} />}
          </ThemeIcon>
      )}
      rightSection={<Badge color={statusTone[task.status]} variant="light">{t(`status.${task.status}`)}</Badge>}
      title={t(task.titleKey)}
    >
      <Stack className="h-full p-4" gap={14}>

        <Stack gap={5}>
          <Text className={styles.coreTaskType}>{task.type}</Text>
          <Text className={styles.coreTaskSummary}>{t(task.summaryKey)}</Text>
        </Stack>

        <Stack gap={8}>
          <Group className={styles.coreMetaRow}>
            <Text>{t(task.actorKey)}</Text>
            <Text>{t(task.etaKey)}</Text>
          </Group>
          <Progress value={task.progress} radius="xl" size="sm" />
          <Group className={styles.coreMetaRow}>
            <Text>{task.sourceKey ? t(task.sourceKey) : task.source}</Text>
            <Text>{task.progress}%</Text>
          </Group>
        </Stack>
      </Stack>
    </AppCard>
  )
}

export default function CoreView() {
  const { t } = useTranslation()

  return (
    <Box component="section" className={styles.coreWorkspace} aria-label="Core">
      <Stack gap={18}>
        <Group className={styles.coreHero}>
          <ThemeIcon className={styles.coreHeroIcon} variant="light">
            <IconCpu2 size={28} stroke={1.8} />
          </ThemeIcon>
          <Stack gap={4}>
            <Title order={2} className={styles.coreTitle}>{t('core.hero.taskTitle')}</Title>
            <Text className={styles.coreSubtitle}>{t('core.hero.taskSubtitle')}</Text>
          </Stack>
        </Group>

        <SimpleGrid minColWidth="260px" spacing={14}>
          {coreTaskCards.map((task) => <CoreTaskCard task={task} key={task.id} />)}
        </SimpleGrid>
      </Stack>
    </Box>
  )
}
