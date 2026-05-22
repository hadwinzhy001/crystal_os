import { Suspense, lazy } from 'react'
import { Box, Stack } from '@mantine/core'
import DashboardSectionPlaceholder from './DashboardSectionPlaceholder'
import RightTaskPanel from './RightTaskPanel'
import { AppSkeletonBlock } from '../../shared/ui/AppSkeleton'
import { dashboardSections, skillSection } from './dashboardMockData'
import { workspaceStyles as styles } from './workspaceStyles'

const SourcesView = lazy(() => import('./SourcesView'))
const ChatView = lazy(() => import('./ChatView'))
const CoreView = lazy(() => import('./CoreView'))
const LineageView = lazy(() => import('./LineageView'))
const RoleView = lazy(() => import('./RoleView'))
const SpaceEmptyView = lazy(() => import('./SpaceEmptyView'))
const TeamView = lazy(() => import('./TeamView'))

function WorkspaceFallback() {
  return (
    <Box className={`min-h-0 overflow-hidden ${styles.pageFrame}`}>
      <AppSkeletonBlock className="rounded-[var(--dashboard-radius-lg)] border border-dashboard-border bg-dashboard-card p-4" rows={4} />
    </Box>
  )
}

export default function Workspace({ activeView = 'home', loading = false, spaces = [], selectedSpace = null, token = '', onBackHome, onDeleteSource, onDeleteSources, onDownloadSource, onDownloadSources, onListSources, onPreviewSource, onUploadSource }) {
  if (activeView === 'chat') {
    return (
      <Suspense fallback={<WorkspaceFallback />}>
        <ChatView token={token} spaces={spaces} />
      </Suspense>
    )
  }

  if (activeView === 'sources') {
    return (
      <Suspense fallback={<WorkspaceFallback />}>
        <SourcesView
          onBack={onBackHome}
          onDownloadSource={onDownloadSource}
          onDownloadSources={onDownloadSources}
          onPreviewSource={onPreviewSource}
          onDeleteSource={onDeleteSource}
          onDeleteSources={onDeleteSources}
          onListSources={onListSources}
          onUploadSource={onUploadSource}
          spaces={spaces}
        />
      </Suspense>
    )
  }

  if (activeView === 'tasks') {
    return (
      <Suspense fallback={<WorkspaceFallback />}>
        <CoreView />
      </Suspense>
    )
  }

  if (activeView === 'team') {
    return (
      <Suspense fallback={<WorkspaceFallback />}>
        <TeamView />
      </Suspense>
    )
  }

  if (activeView === 'context') {
    return (
      <Suspense fallback={<WorkspaceFallback />}>
        <LineageView />
      </Suspense>
    )
  }

  if (activeView === 'role') {
    return (
      <Suspense fallback={<WorkspaceFallback />}>
        <RoleView />
      </Suspense>
    )
  }

  if (activeView === 'skill') {
    return (
      <Box component="section" className={styles.coreWorkspace} aria-label="Skill">
        <DashboardSectionPlaceholder section={skillSection} />
      </Box>
    )
  }

  if (selectedSpace) {
    return (
      <Suspense fallback={<WorkspaceFallback />}>
        <SpaceEmptyView space={selectedSpace} onBack={onBackHome} />
      </Suspense>
    )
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
