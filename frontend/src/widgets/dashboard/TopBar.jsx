import { ActionIcon, Box, Group, Indicator, Kbd, Stack, Text, TextInput, Title } from '@mantine/core'
import { IconBell, IconSearch } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import LanguageToggle from '../../shared/ui/LanguageToggle'
import ThemeToggle from '../../shared/ui/ThemeToggle'
import { globalInteraction, dashboardText } from '../../shared/ui/uiTokens'

export default function TopBar({ showGreetingIcon = true, subtitle, title }) {
  const { t } = useTranslation()
  const resolvedTitle = title || t('topBar.greeting')
  const resolvedSubtitle = subtitle || t('topBar.subtitle')

  // TODO: 对应 tmp/prd/dashboard/03-topbar.md 的第一阶段交互，后续再接入搜索和通知 API。
  return (
    <Box component="header" className="flex h-[var(--dashboard-topbar-height)] items-center justify-between gap-[18px] px-6 max-[1024px]:px-4">
      <Stack className="min-w-0" gap={0}>
        <Title order={1} className={`m-0 ${dashboardText.pageTitle}`}>
          {resolvedTitle}{showGreetingIcon ? <span aria-hidden="true"> 👋</span> : null}
        </Title>
        <Text className={`m-0 mt-1 ${dashboardText.pageSubtitle}`}>{resolvedSubtitle}</Text>
      </Stack>

      <Group className="flex-none gap-3">
        <TextInput
          classNames={{
            root: 'w-[300px] max-[1280px]:w-60 max-[1024px]:hidden',
            input: 'h-[38px] rounded-[10px] border border-[var(--dashboard-border-strong)] bg-dashboard-control text-xs text-dashboard-text shadow-[0_6px_18px_rgba(59,78,130,0.035)]',
            section: 'text-[var(--dashboard-search-icon)]',
          }}
          leftSection={<IconSearch size={18} stroke={1.8} />}
          rightSection={<Kbd className="h-[22px] min-w-8 rounded-md bg-dashboard-icon text-[12px] font-medium text-dashboard-iconMuted">⌘ K</Kbd>}
          rightSectionWidth={54}
          placeholder={t('topBar.searchPlaceholder')}
          aria-label={t('topBar.searchLabel')}
        />

        <Indicator className="[&_.mantine-Indicator-indicator]:bg-[var(--dashboard-red)] [&_.mantine-Indicator-indicator]:text-[12px] [&_.mantine-Indicator-indicator]:font-semibold" label="2" size={16} offset={6}>
          <ActionIcon className={`h-[38px] w-10 rounded-[10px] text-dashboard-iconMuted ${globalInteraction.iconButton}`} variant="subtle" aria-label={t('topBar.notifications')}>
            <IconBell size={21} stroke={1.8} />
          </ActionIcon>
        </Indicator>

        <LanguageToggle />
        <ThemeToggle />
      </Group>
    </Box>
  )
}
