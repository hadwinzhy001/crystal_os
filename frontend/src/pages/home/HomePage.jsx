import DashboardSectionPlaceholder from '../../widgets/dashboard/DashboardSectionPlaceholder'
import RightTaskPanel from '../../widgets/dashboard/RightTaskPanel'
import { dashboardSections } from '../../widgets/dashboard/dashboardMockData'
import { ProductWorkspaceLayout } from '../../shared/shell/ProductWorkspace'

export default function HomePage({ loading = false }) {
  return (
    <ProductWorkspaceLayout loading={loading} rightPanel={<RightTaskPanel loading={loading} />}>
      {/* TODO: 对应 tmp/prd/dashboard/04-workspace.md，业务 API 接入后用真实 Dashboard widget 替换占位区。 */}
      {dashboardSections.map((section) => (
        <DashboardSectionPlaceholder section={section} key={section.id} />
      ))}
    </ProductWorkspaceLayout>
  )
}
