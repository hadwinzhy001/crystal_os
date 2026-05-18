import { useEffect, useRef, useState } from 'react'
import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Group,
  HoverCard,
  Menu,
  Modal,
  Paper,
  ScrollArea,
  Stack,
  Text,
  Textarea,
  TextInput,
  ThemeIcon,
  Tooltip,
  UnstyledButton,
} from '@mantine/core'
import {
  IconChevronRight,
  IconDots,
  IconHelpCircle,
  IconLogout,
  IconPalette,
  IconPencil,
  IconPlus,
  IconSettings,
  IconTrash,
  IconUpload,
  IconUser,
  IconUserCircle,
} from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import logoImage from '../../assets/login-logo.webp'
import { agentNavItems, primaryNavItems, spaceIconOptions, systemNavItems } from './dashboardMockData'
import { DashboardIcon } from './iconMap'
import { sidebarStyles as styles } from './sidebarStyles'

const VISIBLE_SPACE_LIMIT = 6

function NavItem({ item, onClick }) {
  const { t } = useTranslation()

  return (
    <UnstyledButton
      className={`${styles.navItem} ${item.active ? styles.active : ''}`}
      type="button"
      onClick={onClick}
    >
      <ThemeIcon className={`${styles.navIcon} ${item.color ? styles[item.color] : ''}`} variant="light">
        <DashboardIcon name={item.icon} />
      </ThemeIcon>
      <Text className={styles.navLabel}>{item.labelKey ? t(item.labelKey) : item.label}</Text>
      {item.badge ? <Badge className={styles.badge}>{item.badge}</Badge> : null}
    </UnstyledButton>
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

function SpaceItem({ editing, item, onCancelRename, onDelete, onRename, onRenameChange, onRenameSubmit, onSelect }) {
  const [menuOpened, setMenuOpened] = useState(false)
  const inputRef = useRef(null)
  const menuCloseTimer = useRef(null)
  const { t } = useTranslation()

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus()
      inputRef.current?.select()
    }
  }, [editing])

  function handleRenameKeyDown(event) {
    if (event.key === 'Enter') {
      event.preventDefault()
      onRenameSubmit()
    }

    if (event.key === 'Escape') {
      event.preventDefault()
      onCancelRename()
    }
  }

  function openMenu() {
    window.clearTimeout(menuCloseTimer.current)
    setMenuOpened(true)
  }

  function closeMenuSoon() {
    window.clearTimeout(menuCloseTimer.current)
    menuCloseTimer.current = window.setTimeout(() => setMenuOpened(false), 120)
  }

  if (editing) {
    return (
      <Box className={styles.spaceItem}>
        <Box className={`${styles.inlineRenameItem} ${item.active ? styles.active : ''}`}>
          <ThemeIcon className={`${styles.navIcon} ${item.color ? styles[item.color] : ''}`} variant="light">
            <DashboardIcon name={item.icon} />
          </ThemeIcon>
          <TextInput
            ref={inputRef}
            classNames={{ root: styles.inlineRenameRoot, input: styles.inlineRenameInput }}
            value={item.editName}
            disabled={item.renaming}
            aria-label={t('sidebar.renameSpace', { name: item.label })}
            onBlur={onRenameSubmit}
            onChange={(event) => onRenameChange(event.currentTarget.value)}
            onKeyDown={handleRenameKeyDown}
          />
        </Box>
      </Box>
    )
  }

  return (
    <Box className={styles.spaceItem}>
      <NavItem item={item} onClick={() => onSelect(item)} />
      <Menu
        opened={menuOpened}
        position="right-start"
        shadow="md"
        width={180}
        onChange={setMenuOpened}
      >
        <Menu.Target>
          <ActionIcon
            className={styles.spaceMenuButton}
            variant="subtle"
            aria-label={t('sidebar.openActions', { name: item.label })}
            onMouseEnter={openMenu}
            onMouseLeave={closeMenuSoon}
            onClick={(event) => event.stopPropagation()}
          >
            <IconDots size={18} stroke={1.8} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown
          className={styles.spaceMenu}
          onMouseEnter={openMenu}
          onMouseLeave={closeMenuSoon}
        >
          <Menu.Item className={styles.menuItem} leftSection={<IconPencil size={16} stroke={1.8} />} onClick={() => onRename(item)}>
            {t('sidebar.renameProject')}
          </Menu.Item>
          <Menu.Divider />
          <Menu.Item className={styles.menuItemDanger} color="red" leftSection={<IconTrash size={16} stroke={1.8} />} onClick={() => onDelete(item)}>
            {t('sidebar.deleteProject')}
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </Box>
  )
}

function SpaceSection({ items, onDelete, onRename, onSelect }) {
  const [editingSpaceId, setEditingSpaceId] = useState('')
  const [editName, setEditName] = useState('')
  const [renaming, setRenaming] = useState(false)
  const visibleItems = items.slice(0, VISIBLE_SPACE_LIMIT)
  const hiddenItems = items.slice(VISIBLE_SPACE_LIMIT)
  const { t } = useTranslation()

  function startRename(item) {
    setEditingSpaceId(item.id)
    setEditName(item.label)
  }

  function cancelRename() {
    if (renaming) return
    setEditingSpaceId('')
    setEditName('')
  }

  async function submitRename() {
    if (!editingSpaceId || renaming) return
    const item = items.find((space) => space.id === editingSpaceId)
    const trimmedName = editName.trim()

    if (!item || !trimmedName || trimmedName === item.label) {
      cancelRename()
      return
    }

    setRenaming(true)
    try {
      await onRename(item.id, { name: trimmedName })
      setEditingSpaceId('')
      setEditName('')
    } finally {
      setRenaming(false)
    }
  }

  function renderSpaceItem(item) {
    return (
      <SpaceItem
        editing={editingSpaceId === item.id}
        item={{
          ...item,
          editName,
          renaming,
        }}
        key={item.id}
        onCancelRename={cancelRename}
        onDelete={onDelete}
        onRename={startRename}
        onRenameChange={setEditName}
        onRenameSubmit={submitRename}
        onSelect={onSelect}
      />
    )
  }

  return (
    <Box component="nav" className={styles.navSection} aria-label={t('nav.spaces')}>
      {visibleItems.map(renderSpaceItem)}
      {hiddenItems.length > 0 ? (
        <HoverCard
          openDelay={120}
          closeDelay={180}
          position="right-start"
          shadow="md"
          withinPortal
        >
          <HoverCard.Target>
            <UnstyledButton className={styles.moreSpacesTrigger} type="button">
              <ThemeIcon className={styles.navIcon} variant="light">
                <IconDots size={20} stroke={1.8} />
              </ThemeIcon>
              <Text className={styles.navLabel}>{t('nav.more')}</Text>
            </UnstyledButton>
          </HoverCard.Target>
          <HoverCard.Dropdown className={styles.moreSpacesPanel}>
            <Box className={styles.moreSpacesList}>
              {hiddenItems.map(renderSpaceItem)}
            </Box>
          </HoverCard.Dropdown>
        </HoverCard>
      ) : null}
    </Box>
  )
}

function SpaceCreateModal({ opened, onClose, onCreateSpace }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [selectedIcon, setSelectedIcon] = useState(spaceIconOptions[0].value)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const { t } = useTranslation()

  async function handleSubmit(event) {
    event.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) {
      setError(t('sidebar.spaceNameRequired'))
      return
    }

    setSubmitting(true)
    setError('')

    try {
      await onCreateSpace({ name: trimmedName, description, icon: selectedIcon })
      setName('')
      setDescription('')
      setSelectedIcon(spaceIconOptions[0].value)
      onClose()
    } catch {
      setError(t('sidebar.spaceCreateFailed'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal opened={opened} onClose={onClose} title={t('sidebar.newSpace')} centered>
      <form className={styles.spaceForm} onSubmit={handleSubmit}>
        <TextInput
          label={t('common.name')}
          placeholder={t('sidebar.projectSpaceName')}
          value={name}
          disabled={submitting}
          error={error || undefined}
          onChange={(event) => setName(event.currentTarget.value)}
        />
        <Stack gap={8}>
          <Text component="span" className={styles.fieldLabel}>{t('common.icon')}</Text>
          <Group className={styles.iconPicker} role="radiogroup" aria-label={t('sidebar.spaceIcon')}>
            {spaceIconOptions.map((option) => (
              <Tooltip label={t(option.labelKey)} key={option.value}>
                <UnstyledButton
                  aria-label={t(option.labelKey)}
                  aria-checked={selectedIcon === option.value}
                  className={`${styles.iconOption} ${selectedIcon === option.value ? styles.iconOptionSelected : ''}`}
                  disabled={submitting}
                  role="radio"
                  type="button"
                  onClick={() => setSelectedIcon(option.value)}
                >
                  <DashboardIcon name={option.value} size={19} />
                </UnstyledButton>
              </Tooltip>
            ))}
          </Group>
        </Stack>
        <Textarea
          label={t('common.description')}
          placeholder={t('common.optional')}
          value={description}
          disabled={submitting}
          minRows={3}
          onChange={(event) => setDescription(event.currentTarget.value)}
        />
        <Group className={styles.formActions}>
          <Button variant="subtle" disabled={submitting} onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" loading={submitting}>{t('common.create')}</Button>
        </Group>
      </form>
    </Modal>
  )
}

function SpaceDeleteModal({ opened, space, onClose, onDeleteSpace }) {
  const [submitting, setSubmitting] = useState(false)
  const { t } = useTranslation()

  async function handleDelete() {
    if (!space) return
    setSubmitting(true)
    try {
      await onDeleteSpace(space.id)
      onClose()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal opened={opened} onClose={onClose} title={t('sidebar.deleteSpace')} centered>
      <Stack gap={16}>
        <Text className={styles.deleteMessage}>
          {t('sidebar.deleteSpaceConfirm', { name: space?.name || '' })}
        </Text>
        <Group className={styles.formActions}>
          <Button variant="subtle" disabled={submitting} onClick={onClose}>{t('common.cancel')}</Button>
          <Button color="red" loading={submitting} leftSection={<IconTrash size={16} stroke={1.8} />} onClick={handleDelete}>
            {t('common.delete')}
          </Button>
        </Group>
      </Stack>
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
  onDeleteSpace,
  onLogout,
  onRenameSpace,
  onSelectAddInput,
  onSelectHome,
  onSelectSpace,
  onSelectSystem,
}) {
  const [createOpened, setCreateOpened] = useState(false)
  const [deleteSpace, setDeleteSpace] = useState(null)
  const { t } = useTranslation()
  const primaryItems = primaryNavItems.map((item) => ({ ...item, active: activeView === item.id }))
  const spaceItems = [...spaces].sort((left, right) => {
    const leftTime = Date.parse(left.created_at || '') || 0
    const rightTime = Date.parse(right.created_at || '') || 0
    return rightTime - leftTime
  }).map((space, index) => ({
    ...space,
    id: space.id,
    label: space.name,
    icon: space.icon || 'folder',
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
      <SpaceDeleteModal
        opened={Boolean(deleteSpace)}
        space={deleteSpace}
        onClose={() => setDeleteSpace(null)}
        onDeleteSpace={onDeleteSpace}
      />

      <Group className={styles.brand}>
        <img src={logoImage} alt="Crystal OS" className={styles.brandLogo} />
        <Text component="strong" className={styles.brandText}>Crystal OS</Text>
      </Group>

      <ScrollArea className={styles.navScrollArea} type="never">
        <NavSection items={primaryItems} label={t('nav.primary')} onSelect={(item) => onSelectHome(item.id)} />

        <UnstyledButton
          className={`${styles.navItem} ${activeView === 'add-input' ? styles.active : ''}`}
          type="button"
          onClick={onSelectAddInput}
        >
          <ThemeIcon className={styles.navIcon} variant="light">
            <IconUpload size={18} stroke={1.8} />
          </ThemeIcon>
          <Text className={styles.navLabel}>{t('nav.addInput')}</Text>
        </UnstyledButton>

        <Group className={styles.sectionHeader}>
          <Text className={styles.sectionTitle}>{t('nav.spaces')}</Text>
          <ActionIcon
            className={styles.addSpaceButton}
            variant="subtle"
            aria-label={t('sidebar.createSpace')}
            onClick={() => setCreateOpened(true)}
          >
            <IconPlus size={16} stroke={1.8} />
          </ActionIcon>
        </Group>
        {spacesLoading ? <Text className={styles.navState}>{t('common.loading')}</Text> : null}
        {spacesError ? <Text className={styles.navState}>{spacesError}</Text> : null}
        {!spacesLoading && !spacesError && spaceItems.length === 0 ? (
          <Text className={styles.navState}>{t('sidebar.noSpaces')}</Text>
        ) : null}
        <SpaceSection
          items={spaceItems}
          onDelete={setDeleteSpace}
          onRename={onRenameSpace}
          onSelect={(item) => onSelectSpace(item.id)}
        />

        <Group className={styles.sectionHeader}>
          <Text className={styles.sectionTitle}>{t('nav.system')}</Text>
        </Group>
        <NavSection
          items={systemNavItems.map((item) => ({ ...item, active: activeView === item.id }))}
          label={t('nav.system')}
          onSelect={(item) => onSelectSystem(item.id)}
        />

        <Group className={styles.sectionHeader}>
          <Text className={styles.sectionTitle}>{t('nav.agent')}</Text>
        </Group>
        <NavSection
          items={agentNavItems.map((item) => ({ ...item, active: activeView === item.id }))}
          label={t('nav.agent')}
          onSelect={(item) => onSelectSystem(item.id)}
        />

      </ScrollArea>

      <Box className={styles.userDock}>
        <Menu position="top-start" shadow="md" width={276}>
          <Menu.Target>
            <UnstyledButton className={styles.userProfile} aria-label={t('sidebar.accountMenu')}>
              <ThemeIcon className={styles.avatarIcon} variant="light">
                <IconUser size={19} stroke={1.8} />
              </ThemeIcon>
              <Stack className={styles.userCopy} gap={1}>
                <Text className={styles.userName}>admin</Text>
                <Text className={styles.userRole}>{t('sidebar.administrator')}</Text>
              </Stack>
              <IconChevronRight size={16} stroke={1.8} />
            </UnstyledButton>
          </Menu.Target>
          <Menu.Dropdown className={styles.accountMenu}>
            <Group className={styles.accountHeader}>
              <ThemeIcon className={styles.avatarIconSmall} variant="light">
                <IconUser size={18} stroke={1.8} />
              </ThemeIcon>
              <Stack className={styles.userCopy} gap={1}>
                <Text className={styles.userName}>admin</Text>
                <Text className={styles.userRole}>{t('sidebar.administrator')}</Text>
              </Stack>
            </Group>
            <Menu.Divider />
            <Menu.Item className={styles.menuItem} leftSection={<IconPalette size={17} stroke={1.8} />}>{t('sidebar.personalization')}</Menu.Item>
            <Menu.Item className={styles.menuItem} leftSection={<IconUserCircle size={17} stroke={1.8} />}>{t('sidebar.profile')}</Menu.Item>
            <Menu.Item className={styles.menuItem} leftSection={<IconSettings size={17} stroke={1.8} />}>{t('sidebar.settings')}</Menu.Item>
            <Menu.Divider />
            <Menu.Item className={styles.menuItem} leftSection={<IconHelpCircle size={17} stroke={1.8} />}>{t('sidebar.help')}</Menu.Item>
            <Menu.Item className={styles.menuItem} leftSection={<IconLogout size={17} stroke={1.8} />} onClick={onLogout}>
              {t('sidebar.signOut')}
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      </Box>
    </Paper>
  )
}
