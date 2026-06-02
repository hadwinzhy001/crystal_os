import { Suspense, lazy } from 'react'
import { Box } from '@mantine/core'
import { productPageFrame } from '../../shared/shell/ProductWorkspace'
import { AppSkeletonBlock } from '../../shared/ui/AppSkeleton'

const ContextPage = lazy(() => import('../../pages/context/ContextPage'))
const HomePage = lazy(() => import('../../pages/home/HomePage'))
const RolePage = lazy(() => import('../../pages/role/RolePage'))
const SkillPage = lazy(() => import('../../pages/skill/SkillPage'))
const SourcesPage = lazy(() => import('../../pages/sources/SourcesPage'))
const SpacePage = lazy(() => import('../../pages/spaces/SpacePage'))
const TasksPage = lazy(() => import('../../pages/tasks/TasksPage'))
const TeamPage = lazy(() => import('../../pages/team/TeamPage'))
const WorkbenchPage = lazy(() => import('../../pages/workbench/WorkbenchPage'))

function WorkspaceFallback() {
  return (
    <Box className={`min-h-0 overflow-hidden ${productPageFrame}`}>
      <AppSkeletonBlock className="rounded-[var(--dashboard-radius-lg)] border border-dashboard-border bg-dashboard-card p-4" rows={4} />
    </Box>
  )
}

export default function Workspace({ activeView = 'home', loading = false, spaces = [], selectedSpace = null, token = '', onDeleteSource, onDeleteSources, onDownloadSource, onDownloadSources, onListSources, onNavigateBack, onUploadSource }) {
  if (activeView === 'workbench') {
    return (
      <Suspense fallback={<WorkspaceFallback />}>
        <WorkbenchPage token={token} spaces={spaces} onUploadSource={onUploadSource} />
      </Suspense>
    )
  }

  if (activeView === 'sources') {
    return (
      <Suspense fallback={<WorkspaceFallback />}>
        <SourcesPage
          onDownloadSource={onDownloadSource}
          onDownloadSources={onDownloadSources}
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
        <TasksPage />
      </Suspense>
    )
  }

  if (activeView === 'team') {
    return (
      <Suspense fallback={<WorkspaceFallback />}>
        <TeamPage />
      </Suspense>
    )
  }

  if (activeView === 'context') {
    return (
      <Suspense fallback={<WorkspaceFallback />}>
        <ContextPage />
      </Suspense>
    )
  }

  if (activeView === 'role') {
    return (
      <Suspense fallback={<WorkspaceFallback />}>
        <RolePage />
      </Suspense>
    )
  }

  if (activeView === 'skill') {
    return (
      <Suspense fallback={<WorkspaceFallback />}>
        <SkillPage />
      </Suspense>
    )
  }

  if (selectedSpace) {
    return (
      <Suspense fallback={<WorkspaceFallback />}>
        <SpacePage selectedSpace={selectedSpace} onNavigateBack={onNavigateBack} />
      </Suspense>
    )
  }

  return (
    <Suspense fallback={<WorkspaceFallback />}>
      <HomePage loading={loading} />
    </Suspense>
  )
}
