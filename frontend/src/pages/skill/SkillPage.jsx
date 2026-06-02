import { Box } from '@mantine/core'
import DashboardSectionPlaceholder from '../../widgets/home/DashboardSectionPlaceholder'
import { skillSection } from '../../widgets/workspace/demoData'
import { workspaceStyles as styles } from '../../widgets/workspace/workspaceStyles'

export default function SkillPage() {
  return (
    <Box component="section" className={styles.coreWorkspace} aria-label="Skill">
      <DashboardSectionPlaceholder section={skillSection} />
    </Box>
  )
}
