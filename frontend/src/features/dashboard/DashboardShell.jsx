import { Box, useComputedColorScheme } from '@mantine/core'
import Sidebar from './Sidebar'
import TopBar from './TopBar'
import Workspace from './Workspace'
import bgDarkImage from '../../assets/app-bg-dark.webp'
import bgLightImage from '../../assets/app-bg-light.webp'
import styles from './DashboardShell.module.css'

export default function DashboardShell({ loading = false, onLogout }) {
  const colorScheme = useComputedColorScheme('light')
  // 对应 tmp/prd/dashboard/01-shell-layout.md：Shell 只负责稳定页面骨架，背景沿用产品统一视觉。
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
