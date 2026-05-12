import DashboardSectionPlaceholder from './DashboardSectionPlaceholder'
import RightTaskPanel from './RightTaskPanel'
import { dashboardSections } from './dashboardMockData'
import styles from './Workspace.module.css'

export default function Workspace({ loading = false }) {
  return (
    <section className={styles.workspace} aria-busy={loading} aria-label="Dashboard workspace">
      <div className={styles.contentColumn}>
        {dashboardSections.map((section) => (
          <DashboardSectionPlaceholder section={section} key={section.id} />
        ))}
      </div>
      <RightTaskPanel loading={loading} />
    </section>
  )
}
