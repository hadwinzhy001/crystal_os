import { Badge, Box, Group, SimpleGrid, Stack, Text, ThemeIcon, Title } from '@mantine/core'
import { IconUserCog } from '@tabler/icons-react'
import AppCard from '../../shared/ui/AppCard'
import { coreRoleCards } from './dashboardMockData'
import { workspaceStyles as styles } from './workspaceStyles'

const statusTone = {
  active: 'green',
  drafting: 'yellow',
  standby: 'gray',
}

export default function RoleView() {
  return (
    <Box component="section" className={styles.coreWorkspace} aria-label="Role">
      <Stack gap={18}>
        <Group className={styles.coreHero}>
          <ThemeIcon className={styles.coreHeroIcon} variant="light">
            <IconUserCog size={28} stroke={1.8} />
          </ThemeIcon>
          <Stack gap={4}>
            <Title order={2} className={styles.coreTitle}>Role</Title>
            <Text className={styles.coreSubtitle}>Agent Team 中各个角色的职责、权限和当前状态。</Text>
          </Stack>
        </Group>

        <SimpleGrid cols={{ base: 1, md: 2, xl: 3 }} spacing={14}>
          {coreRoleCards.map((role) => (
            <AppCard
              key={role.id}
              leftSection={(
                <ThemeIcon className={styles.coreCardIcon} variant="light">
                  <IconUserCog size={19} stroke={1.8} />
                </ThemeIcon>
              )}
              rightSection={<Badge color={statusTone[role.status]} variant="light">{role.status}</Badge>}
              title={role.name}
            >
              <Stack className="h-full p-4" gap={12}>
                <Stack gap={4}>
                  <Text className={styles.coreTaskType}>{role.scope}</Text>
                  <Text className={styles.coreTaskSummary}>Owner: {role.owner}</Text>
                </Stack>
                <Text className={styles.coreMetaRow}>{role.permissions.join(' / ')}</Text>
              </Stack>
            </AppCard>
          ))}
        </SimpleGrid>
      </Stack>
    </Box>
  )
}
