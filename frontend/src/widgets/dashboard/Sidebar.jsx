import { useState } from 'react'
import {
  ActionIcon,
  Avatar,
  Badge,
  Box,
  Button,
  Divider,
  Group,
  Modal,
  NavLink,
  Paper,
  ScrollArea,
  Stack,
  Text,
  Textarea,
  TextInput,
  ThemeIcon,
  UnstyledButton,
} from '@mantine/core'
import { CrystalIcon } from '../../shared/icons/icons'
import { IconChevronRight, IconPlus } from '@tabler/icons-react'
import { primaryNavItems, utilityNavItems } from './dashboardMockData'
import { DashboardIcon } from './iconMap'
import styles from './Sidebar.module.css'

function NavItem({ item, onClick }) {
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
      onClick={onClick}
    />
  )
}

function NavSection({ items, label, onSelect }) {
  return (
    <Box component="nav" className={styles.navSection} aria-label={label}>
      {items.map((item) => (
        <NavItem item={item} key={item.id} onClick={() => onSelect?.(item)} />
      ))}
    </Box>
  )
}

function SpaceCreateModal({ opened, onClose, onCreateSpace }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) {
      setError('请输入 Space 名称')
      return
    }

    setSubmitting(true)
    setError('')

    try {
      await onCreateSpace({ name: trimmedName, description })
      setName('')
      setDescription('')
      onClose()
    } catch {
      setError('Space 创建失败')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal opened={opened} onClose={onClose} title="New Space" centered>
      <form className={styles.spaceForm} onSubmit={handleSubmit}>
        <TextInput
          label="Name"
          placeholder="Project space name"
          value={name}
          disabled={submitting}
          error={error || undefined}
          onChange={(event) => setName(event.currentTarget.value)}
        />
        <Textarea
          label="Description"
          placeholder="Optional"
          value={description}
          disabled={submitting}
          minRows={3}
          onChange={(event) => setDescription(event.currentTarget.value)}
        />
        <Group className={styles.formActions}>
          <Button variant="subtle" disabled={submitting} onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={submitting}>Create</Button>
        </Group>
      </form>
    </Modal>
  )
}

export default function Sidebar({
  activeView = 'home',
  spaces = [],
  spacesError = '',
  spacesLoading = false,
  selectedSpaceId = '',
  onCreateSpace,
  onLogout,
  onSelectHome,
  onSelectSpace,
}) {
  const [createOpened, setCreateOpened] = useState(false)
  const primaryItems = primaryNavItems.map((item) => ({ ...item, active: activeView === item.id }))
  const spaceItems = spaces.map((space, index) => ({
    ...space,
    id: space.id,
    label: space.name,
    icon: 'box',
    color: ['blue', 'indigo', 'violet', 'green', 'orange'][index % 5],
    active: selectedSpaceId === space.id,
  }))

  return (
    <Paper component="aside" className={styles.sidebar} radius={0} shadow="none">
      <SpaceCreateModal
        opened={createOpened}
        onClose={() => setCreateOpened(false)}
        onCreateSpace={onCreateSpace}
      />

      <Group className={styles.brand}>
        <CrystalIcon size={32} />
        <Text component="strong" className={styles.brandText}>Crystal OS</Text>
      </Group>

      <ScrollArea className={styles.navScrollArea} type="never">
        <NavSection items={primaryItems} label="Primary" onSelect={onSelectHome} />

        <Group className={styles.sectionHeader}>
          <Text className={styles.sectionTitle}>Spaces</Text>
          <ActionIcon
            className={styles.addSpaceButton}
            variant="subtle"
            aria-label="Create space"
            onClick={() => setCreateOpened(true)}
          >
            <IconPlus size={16} stroke={1.8} />
          </ActionIcon>
        </Group>
        {spacesLoading ? <Text className={styles.navState}>Loading...</Text> : null}
        {spacesError ? <Text className={styles.navState}>{spacesError}</Text> : null}
        {!spacesLoading && !spacesError && spaceItems.length === 0 ? (
          <Text className={styles.navState}>No spaces</Text>
        ) : null}
        <NavSection items={spaceItems} label="Spaces" onSelect={(item) => onSelectSpace(item.id)} />

        <Divider className={styles.separator} />
        <NavSection items={utilityNavItems} label="Utilities" />
      </ScrollArea>

      <UnstyledButton className={styles.userProfile} onClick={onLogout} aria-label="Logout">
        <Avatar className={styles.avatar} radius="xl" size={36}>A</Avatar>
        <Stack className={styles.userCopy} gap={1}>
          <Text className={styles.userName}>admin</Text>
          <Text className={styles.userRole}>Administrator</Text>
        </Stack>
        <IconChevronRight size={16} stroke={1.8} />
      </UnstyledButton>
    </Paper>
  )
}
