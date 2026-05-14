import { Box, Stack } from '@mantine/core'
import AddInputView from './AddInputView'
import CoreView from './CoreView'
import DashboardSectionPlaceholder from './DashboardSectionPlaceholder'
import LineageView from './LineageView'
import RightTaskPanel from './RightTaskPanel'
import RoleView from './RoleView'
import SpaceEmptyView from './SpaceEmptyView'
import TeamView from './TeamView'
import { dashboardSections } from './dashboardMockData'
import { workspaceStyles as styles } from './workspaceStyles'

export default function Workspace({ activeView = 'home', loading = false, selectedSpace = null, onBackHome, onListInputs, onUploadInput }) {
  if (activeView === 'add-input') {
    return <AddInputView onBack={onBackHome} onListInputs={onListInputs} onUploadInput={onUploadInput} />
  }

  if (activeView === 'tasks') {
    return <CoreView />
  }

  if (activeView === 'team') {
    return <TeamView />
  }

  if (activeView === 'context') {
    return <LineageView />
  }

  if (activeView === 'role') {
    return <RoleView />
  }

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
