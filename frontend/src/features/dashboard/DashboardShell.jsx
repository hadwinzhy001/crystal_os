import { Box, useComputedColorScheme } from '@mantine/core'
import Sidebar from './Sidebar'
import TopBar from './TopBar'
import Workspace from './Workspace'
import bgDarkImage from '../../assets/app-bg-dark.webp'
import bgLightImage from '../../assets/app-bg-light.webp'
import styles from './DashboardShell.module.css'

export default function DashboardShell({ loading = false, onLogout }) {
  const colorScheme = useComputedColorScheme('light')
  // Reuse the product background treatment from login so both entry states feel connected.
  const bgImage = colorScheme === 'dark' ? bgDarkImage : bgLightImage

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
