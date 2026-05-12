import { Box } from '@mantine/core'
import Sidebar from './Sidebar'
import TopBar from './TopBar'
import Workspace from './Workspace'
import bgImage from '../../assets/login-bg.webp'
import styles from './DashboardShell.module.css'

export default function DashboardShell({ loading = false, onLogout }) {
  return (
    <Box className={styles.shell} style={{ backgroundImage: `url(${bgImage})` }}>
      <Sidebar onLogout={onLogout} />
      <main className={styles.mainArea}>
        <TopBar />
        <Workspace loading={loading} />
      </main>
    </Box>
  )
}
