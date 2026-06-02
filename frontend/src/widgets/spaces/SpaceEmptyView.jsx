import { Box, Button, Stack, Text, ThemeIcon, Title, UnstyledButton } from '@mantine/core'
import { IconBox, IconChevronLeft, IconPlus } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import AppCard from '../../shared/ui/AppCard'
import { workspaceStyles as styles } from '../workspace/workspaceStyles'

export default function SpaceEmptyView({ space, onBack }) {
  const { t } = useTranslation()
  const infoRows = [
    [t('space.info.ownerName'), space.owner_name || t('space.info.unset')],
    [t('space.info.ownerId'), space.owner_id || t('space.info.unset')],
    [t('space.info.id'), space.id],
    [t('space.info.slug'), space.slug],
    [t('space.info.codexCwd'), space.codex_cwd || t('space.info.unset')],
    [t('space.info.sandbox'), t(`space.sandbox.${space.codex_sandbox || 'workspace_write'}`)],
    [t('space.info.approvalMode'), t(`space.approvalMode.${space.codex_approval_mode || 'deny_all'}`)],
    [t('space.info.memory'), t(space.codex_memory_enabled === false ? 'space.memory.disabled' : 'space.memory.enabled')],
  ]

  return (
    <Box component="section" className={styles.spaceWorkspace} aria-label={t('space.aria', { name: space.name })}>
      <AppCard
        className="h-full"
        headerClassName={styles.spaceHeader}
        leftSection={(
          <UnstyledButton
            className={styles.backButton}
            type="button"
            onClick={onBack}
          >
            <IconChevronLeft className={styles.backIcon} size={16} stroke={1.8} />
            <Text component="span" className={styles.backLabel}>{t('common.goBack')}</Text>
          </UnstyledButton>
        )}
        rightSection={<Text className={styles.spaceStatus}>{space.status}</Text>}
        title={space.name}
      >

        <Stack className={styles.spaceBody} gap={12}>
          <ThemeIcon className={styles.spaceIcon} variant="light">
            <IconBox size={28} stroke={1.8} />
          </ThemeIcon>
          <Title order={2} className={styles.spaceTitle}>{space.name}</Title>
          <Text className={styles.spaceDescription}>
            {space.description || t('space.emptyDescription')}
          </Text>
          <Box component="dl" className={styles.spaceInfoGrid}>
            {infoRows.map(([label, value]) => (
              <Box className={styles.spaceInfoRow} key={label}>
                <Text component="dt" className={styles.spaceInfoLabel}>{label}</Text>
                <Text component="dd" className={styles.spaceInfoValue}>{value}</Text>
              </Box>
            ))}
          </Box>
          {/* TODO: 先不要实现 context 映射；后续确认 Space 与 context 的关系后，再在这里加载对应上下文。 */}
          <Button className={styles.spacePrimaryAction} leftSection={<IconPlus size={18} stroke={1.8} />}>
            {t('common.sources')}
          </Button>
        </Stack>
      </AppCard>
    </Box>
  )
}
