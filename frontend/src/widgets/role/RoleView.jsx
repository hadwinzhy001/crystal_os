import { Badge, Box, Group, SimpleGrid, Stack, Text, ThemeIcon, Title } from '@mantine/core'
import { IconUserCog } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import AppCard from '../../shared/ui/AppCard'
import { coreRoleCards } from '../workspace/demoData'
import { workspaceStyles as styles } from '../workspace/workspaceStyles'

const statusTone = {
  active: 'green',
  drafting: 'yellow',
  standby: 'gray',
}

export default function RoleView() {
  const { t } = useTranslation()

  return (
    <Box component="section" className={styles.coreWorkspace} aria-label="Role">
      <Stack gap={18}>
        <Group className={styles.coreHero}>
          <ThemeIcon className={styles.coreHeroIcon} variant="light">
            <IconUserCog size={28} stroke={1.8} />
          </ThemeIcon>
          <Stack gap={4}>
            <Title order={2} className={styles.coreTitle}>{t('core.hero.roleTitle')}</Title>
            <Text className={styles.coreSubtitle}>{t('core.hero.roleSubtitle')}</Text>
          </Stack>
        </Group>

        <SimpleGrid minColWidth="260px" spacing={14}>
          {coreRoleCards.map((role) => (
            <AppCard
              key={role.id}
              leftSection={(
                <ThemeIcon className={styles.coreCardIcon} variant="light">
                  <IconUserCog size={19} stroke={1.8} />
                </ThemeIcon>
              )}
              rightSection={<Badge color={statusTone[role.status]} variant="light">{t(`status.${role.status}`)}</Badge>}
              title={role.name}
            >
              <Stack className="h-full p-4" gap={12}>
                <Stack gap={4}>
                  <Text className={styles.coreTaskType}>{role.scope}</Text>
                  <Text className={styles.coreTaskSummary}>{t('core.owner', { owner: t(role.ownerKey) })}</Text>
                </Stack>
                <Text className={styles.coreMetaRow}>{role.permissionKeys.map((key) => t(key)).join(' / ')}</Text>
              </Stack>
            </AppCard>
          ))}
        </SimpleGrid>
      </Stack>
    </Box>
  )
}
