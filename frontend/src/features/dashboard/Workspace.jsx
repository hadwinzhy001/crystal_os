import { Box, Stack } from '@mantine/core'
import DashboardSectionPlaceholder from './DashboardSectionPlaceholder'
import RightTaskPanel from './RightTaskPanel'
import { dashboardSections } from './dashboardMockData'
import styles from './Workspace.module.css'

export default function Workspace({ loading = false }) {
  return (
    <Box component="section" className={styles.workspace} aria-busy={loading} aria-label="Dashboard workspace">
      <Stack className={styles.contentColumn}>
        {dashboardSections.map((section) => (
          <DashboardSectionPlaceholder section={section} key={section.id} />
        ))}
      </Stack>
      <RightTaskPanel loading={loading} />
    </Box>
  )
}
