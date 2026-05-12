import { Avatar, Badge, Button, Text } from '@mantine/core'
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
    <button className={`${styles.navItem} ${item.active ? styles.active : ''}`} type="button">
      <span className={`${styles.navIcon} ${item.color ? styles[item.color] : ''}`}>
        <DashboardIcon name={item.icon} />
      </span>
      <span className={styles.navLabel}>{item.label}</span>
      {item.badge ? <Badge className={styles.badge}>{item.badge}</Badge> : null}
    </button>
  )
}

export default function Sidebar({ onLogout }) {
  return (
    <aside className={styles.sidebar}>
      <div className={styles.brand}>
        <CrystalIcon size={32} />
        <strong className={styles.brandText}>Crystal OS</strong>
      </div>

      <div className={styles.navScrollArea}>
        <nav className={styles.navSection} aria-label="Primary">
          {primaryNavItems.map((item) => <NavItem item={item} key={item.id} />)}
        </nav>

        <div className={styles.sectionTitle}>Spaces</div>
        <nav className={styles.navSection} aria-label="Spaces">
          {spaceNavItems.map((item) => <NavItem item={item} key={item.id} />)}
        </nav>

        <div className={styles.separator} />
        <nav className={styles.navSection} aria-label="Utilities">
          {utilityNavItems.map((item) => <NavItem item={item} key={item.id} />)}
        </nav>
      </div>

      <button className={styles.userProfile} type="button" onClick={onLogout} aria-label="Logout">
        <Avatar className={styles.avatar} radius="xl" size={40}>A</Avatar>
        <span className={styles.userCopy}>
          <Text className={styles.userName}>admin</Text>
          <Text className={styles.userRole}>Administrator</Text>
        </span>
        <ChevronRightIcon size={16} />
      </button>

      <div className={styles.themeRow}>
        <Button className={styles.themeButton} variant="subtle" aria-label="Settings">
          <SettingsIcon size={18} />
        </Button>
      </div>
    </aside>
  )
}
