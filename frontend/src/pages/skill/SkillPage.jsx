import { Box } from '@mantine/core'
import DashboardSectionPlaceholder from '../../widgets/dashboard/DashboardSectionPlaceholder'
import { skillSection } from '../../widgets/dashboard/dashboardMockData'
import { workspaceStyles as styles } from '../../widgets/dashboard/workspaceStyles'

export default function SkillPage() {
  return (
    <Box component="section" className={styles.coreWorkspace} aria-label="Skill">
      <DashboardSectionPlaceholder section={skillSection} />
    </Box>
  )
}
