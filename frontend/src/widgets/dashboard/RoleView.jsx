import { Badge, Box, Group, Paper, SimpleGrid, Stack, Text, ThemeIcon, Title } from '@mantine/core'
import { IconUserCog } from '@tabler/icons-react'
import { coreRoleCards } from './dashboardMockData'
import styles from './Workspace.module.css'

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
            <Paper className={styles.teamCard} component="article" key={role.id}>
              <Stack gap={12}>
                <Group className={styles.coreCardHeader}>
                  <ThemeIcon className={styles.coreCardIcon} variant="light">
                    <IconUserCog size={19} stroke={1.8} />
                  </ThemeIcon>
                  <Badge color={statusTone[role.status]} variant="light">{role.status}</Badge>
                </Group>
                <Stack gap={4}>
                  <Title order={3} className={styles.coreTaskTitle}>{role.name}</Title>
                  <Text className={styles.coreTaskType}>{role.scope}</Text>
                  <Text className={styles.coreTaskSummary}>Owner: {role.owner}</Text>
                </Stack>
                <Text className={styles.coreMetaRow}>{role.permissions.join(' / ')}</Text>
              </Stack>
            </Paper>
          ))}
        </SimpleGrid>
      </Stack>
    </Box>
  )
}
