import {
  Avatar,
  Badge,
  Box,
  Button,
  Divider,
  Group,
  NavLink,
  Paper,
  ScrollArea,
  Stack,
  Text,
  ThemeIcon,
  UnstyledButton,
} from '@mantine/core'
import {
  ChevronRightIcon,
  CrystalIcon,
  SettingsIcon,
} from '../../components/icons'
import { primaryNavItems, spaceNavItems, utilityNavItems } from './dashboardMockData'
import { DashboardIcon } from './iconMap'
import styles from './Sidebar.module.css'

function NavItem({ item }) {
  return (
    <NavLink
      active={item.active}
      className={`${styles.navItem} ${item.active ? styles.active : ''}`}
      classNames={{ label: styles.navLabel, section: styles.navLinkSection }}
      component="button"
      label={item.label}
      leftSection={(
        <ThemeIcon className={`${styles.navIcon} ${item.color ? styles[item.color] : ''}`} variant="light">
          <DashboardIcon name={item.icon} />
        </ThemeIcon>
      )}
      rightSection={item.badge ? <Badge className={styles.badge}>{item.badge}</Badge> : null}
      type="button"
    />
  )
}

function NavSection({ items, label }) {
  return (
    <Box component="nav" className={styles.navSection} aria-label={label}>
      {items.map((item) => <NavItem item={item} key={item.id} />)}
    </Box>
  )
}

export default function Sidebar({ onLogout }) {
  return (
    <Paper component="aside" className={styles.sidebar} radius={0} shadow="none">
      <Group className={styles.brand}>
        <CrystalIcon size={32} />
        <Text component="strong" className={styles.brandText}>Crystal OS</Text>
      </Group>

      <ScrollArea className={styles.navScrollArea} type="never">
        <NavSection items={primaryNavItems} label="Primary" />

        <Text className={styles.sectionTitle}>Spaces</Text>
        <NavSection items={spaceNavItems} label="Spaces" />

        <Divider className={styles.separator} />
        <NavSection items={utilityNavItems} label="Utilities" />
      </ScrollArea>

      <UnstyledButton className={styles.userProfile} onClick={onLogout} aria-label="Logout">
        <Avatar className={styles.avatar} radius="xl" size={36}>A</Avatar>
        <Stack className={styles.userCopy} gap={1}>
          <Text className={styles.userName}>admin</Text>
          <Text className={styles.userRole}>Administrator</Text>
        </Stack>
        <ChevronRightIcon size={16} />
      </UnstyledButton>

      <Group className={styles.themeRow}>
        <Button className={styles.themeButton} variant="subtle" aria-label="Settings">
          <SettingsIcon size={18} />
        </Button>
      </Group>
    </Paper>
  )
}
