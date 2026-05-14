import { Box, Stack } from '@mantine/core'
import DashboardSectionPlaceholder from './DashboardSectionPlaceholder'
import RightTaskPanel from './RightTaskPanel'
import SpaceEmptyView from './SpaceEmptyView'
import { dashboardSections } from './dashboardMockData'
import styles from './Workspace.module.css'

export default function Workspace({ loading = false, selectedSpace = null, onBackHome }) {
  if (selectedSpace) {
    return <SpaceEmptyView space={selectedSpace} onBack={onBackHome} />
  }

  return (
    <Box component="section" className={styles.workspace} aria-busy={loading} aria-label="Dashboard workspace">
      <Stack className={styles.contentColumn}>
        {/* TODO: 对应 tmp/prd/dashboard/04-workspace.md，业务 API 接入后用真实 Dashboard widget 替换占位区。 */}
        {dashboardSections.map((section) => (
          <DashboardSectionPlaceholder section={section} key={section.id} />
        ))}
      </Stack>
      <RightTaskPanel loading={loading} />
    </Box>
  )
}
