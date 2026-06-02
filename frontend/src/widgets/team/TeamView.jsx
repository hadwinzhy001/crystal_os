import { Badge, Box, Group, Stack, Text, ThemeIcon, Title } from '@mantine/core'
import { IconUsers } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import AppCard from '../../shared/ui/AppCard'
import { coreTeamCards } from '../workspace/demoData'
import { workspaceStyles as styles } from '../workspace/workspaceStyles'

export default function TeamView() {
  const { t } = useTranslation()

  return (
    <Box component="section" className={styles.coreWorkspace} aria-label="Team">
      <Stack gap={18}>
        <Group className={styles.coreHero}>
          <ThemeIcon className={styles.coreHeroIcon} variant="light">
            <IconUsers size={28} stroke={1.8} />
          </ThemeIcon>
          <Stack gap={4}>
            <Title order={2} className={styles.coreTitle}>{t('core.hero.teamTitle')}</Title>
            <Text className={styles.coreSubtitle}>{t('core.hero.teamSubtitle')}</Text>
          </Stack>
        </Group>

        <Stack gap={14}>
          {coreTeamCards.map((team) => (
            <AppCard
              key={team.id}
              rightSection={<Badge variant="light">{t(`status.${team.status}`)}</Badge>}
              title={t(team.nameKey)}
            >
              <Group className="h-full items-start justify-between p-4">
                <Stack gap={6}>
                  <Text className={styles.coreTaskType}>{team.role}</Text>
                  <Text className={styles.coreTaskSummary}>{t('core.current', { task: t(team.currentTaskKey) })}</Text>
                </Stack>
                <Stack className={styles.memberList} gap={5}>
                  {team.members.map((member) => <Text key={member}>{member}</Text>)}
                </Stack>
              </Group>
            </AppCard>
          ))}
        </Stack>
      </Stack>
    </Box>
  )
}
