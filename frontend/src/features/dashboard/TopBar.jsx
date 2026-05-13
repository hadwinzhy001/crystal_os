import { ActionIcon, Box, Button, Group, Indicator, Kbd, Stack, Text, TextInput, Title } from '@mantine/core'
import { IconBell, IconChevronDown, IconPlus, IconSearch } from '@tabler/icons-react'
import ThemeToggle from '../../components/ui/ThemeToggle'
import styles from './TopBar.module.css'

export default function TopBar() {
  // TODO: Wire these controls to command search, notifications, and input creation APIs.
  return (
    <Box component="header" className={styles.topbar}>
      <Stack className={styles.greeting} gap={0}>
        <Title order={1} className={styles.title}>Good morning, admin <span aria-hidden="true">👋</span></Title>
        <Text className={styles.subtitle}>系统正在高效运行中</Text>
      </Stack>

      <Group className={styles.actions}>
        <TextInput
          classNames={{ root: styles.searchRoot, input: styles.searchInput, section: styles.searchSection }}
          leftSection={<IconSearch size={18} stroke={1.8} />}
          rightSection={<Kbd className={styles.shortcut}>⌘ K</Kbd>}
          rightSectionWidth={54}
          placeholder="Search anything..."
          aria-label="Search anything"
        />

        <Indicator className={styles.notificationIndicator} label="2" size={16} offset={6}>
          <ActionIcon className={styles.notification} variant="subtle" aria-label="Notifications">
            <IconBell size={21} stroke={1.8} />
          </ActionIcon>
        </Indicator>

        <ThemeToggle />

        <Button
          className={styles.addButton}
          leftSection={<IconPlus size={18} stroke={1.8} />}
          rightSection={<IconChevronDown size={16} stroke={1.8} />}
        >
          Add Input
        </Button>
      </Group>
    </Box>
  )
}
