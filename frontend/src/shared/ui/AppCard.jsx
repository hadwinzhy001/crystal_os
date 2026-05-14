import { Box, Group, Paper, Text, Title } from '@mantine/core'
import { dashboardText } from './uiTokens'

export default function AppCard({
  children,
  className = '',
  component = 'article',
  contentClassName = '',
  description,
  headerClassName = '',
  leftSection,
  rightSection,
  title,
  titleMeta,
}) {
  return (
    <Paper
      component={component}
      className={`ui-glass grid min-h-0 grid-rows-[auto_minmax(0,1fr)] overflow-hidden rounded-[var(--dashboard-radius-lg)] border border-dashboard-border bg-dashboard-card shadow-dashboard ${className}`}
    >
      <Group component="header" className={`min-h-[58px] items-center justify-between gap-3 border-b border-dashboard-border px-4 py-0 ${headerClassName}`}>
        {leftSection}
        <Group className="min-w-0 flex-1 items-center gap-2">
          {title ? (
            <Title order={2} className={`m-0 ${dashboardText.cardTitle}`}>
              {title}
              {titleMeta ? <Text component="span" className="ml-1 font-normal text-dashboard-muted">{titleMeta}</Text> : null}
            </Title>
          ) : null}
          {description ? <Text className={dashboardText.sectionDescription}>{description}</Text> : null}
        </Group>
        <Group className="flex-none items-center" gap={0}>
          {rightSection}
        </Group>
      </Group>

      <Box className={`min-h-0 overflow-hidden ${contentClassName}`}>
        {children}
      </Box>
    </Paper>
  )
}
