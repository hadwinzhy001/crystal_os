import { Button, TextInput } from '@mantine/core'
import { BellIcon, ChevronDownIcon, PlusIcon, SearchIcon } from '../../components/icons'
import styles from './TopBar.module.css'

export default function TopBar() {
  return (
    <header className={styles.topbar}>
      <div className={styles.greeting}>
        <h1 className={styles.title}>Good morning, admin <span aria-hidden="true">👋</span></h1>
        <p className={styles.subtitle}>系统正在高效运行中</p>
      </div>

      <div className={styles.actions}>
        <TextInput
          classNames={{ root: styles.searchRoot, input: styles.searchInput, section: styles.searchSection }}
          leftSection={<SearchIcon />}
          rightSection={<span className={styles.shortcut}>⌘ K</span>}
          rightSectionWidth={54}
          placeholder="Search anything..."
          aria-label="Search anything"
        />

        <button className={styles.notification} type="button" aria-label="Notifications">
          <BellIcon />
          <span className={styles.notificationBadge}>2</span>
        </button>

        <Button className={styles.addButton} leftSection={<PlusIcon />} rightSection={<ChevronDownIcon size={16} />}>
          Add Input
        </Button>
      </div>
    </header>
  )
}
