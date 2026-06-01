import { ActionIcon, Box, Group, Indicator, Kbd, Stack, Text, TextInput, Title } from '@mantine/core'
import { IconBell, IconSearch } from '@tabler/icons-react'
import { globalInteraction, dashboardText } from '../ui/uiTokens'

export default function ProductTopBar({
  actions = null,
  notificationAriaLabel = '',
  notificationLabel = '',
  searchAriaLabel = '',
  searchPlaceholder = '',
  showGreetingIcon = false,
  subtitle = '',
  title = '',
}) {
  return (
    <Box component="header" className="flex h-[var(--dashboard-topbar-height)] items-center justify-between gap-[18px] px-6 max-[1024px]:px-4">
      <Stack className="min-w-0" gap={0}>
        <Group className="min-w-0 gap-3 max-[768px]:flex-wrap">
          <Title order={1} className={`m-0 ${dashboardText.pageTitle}`}>
            {title}{showGreetingIcon ? <span aria-hidden="true"> 👋</span> : null}
          </Title>
          {subtitle ? <Text className={`m-0 ${dashboardText.pageSubtitle}`}>{subtitle}</Text> : null}
        </Group>
      </Stack>

      <Group className="flex-none gap-3">
        {searchPlaceholder ? (
          <TextInput
            classNames={{
              root: 'w-[300px] max-[1280px]:w-60 max-[1024px]:hidden',
              input: 'h-[38px] rounded-[10px] border border-[var(--dashboard-border-strong)] bg-dashboard-control text-xs text-dashboard-text shadow-[0_6px_18px_rgba(59,78,130,0.035)]',
              section: 'text-[var(--dashboard-search-icon)]',
            }}
            leftSection={<IconSearch size={18} stroke={1.8} />}
            rightSection={<Kbd className="h-[22px] min-w-8 rounded-md bg-dashboard-icon text-[12px] font-normal text-dashboard-iconMuted">⌘ K</Kbd>}
            rightSectionWidth={54}
            placeholder={searchPlaceholder}
            aria-label={searchAriaLabel || searchPlaceholder}
          />
        ) : null}

        {notificationAriaLabel ? (
          <Indicator className="[&_.mantine-Indicator-indicator]:bg-[var(--dashboard-red)] [&_.mantine-Indicator-indicator]:text-[12px] [&_.mantine-Indicator-indicator]:font-semibold" label={notificationLabel} size={16} offset={6}>
            <ActionIcon className={`h-[38px] w-10 rounded-[10px] text-dashboard-iconMuted ${globalInteraction.iconButton}`} variant="subtle" aria-label={notificationAriaLabel}>
              <IconBell size={21} stroke={1.8} />
            </ActionIcon>
          </Indicator>
        ) : null}

        {actions}
      </Group>
    </Box>
  )
}
