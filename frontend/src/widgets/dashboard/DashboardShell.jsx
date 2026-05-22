import { useEffect, useState } from 'react'
import { Box, useComputedColorScheme } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'
import Sidebar from './Sidebar'
import TopBar from './TopBar'
import Workspace from './Workspace'
import bgDarkImage from '../../assets/app-bg-dark.webp'
import bgLightImage from '../../assets/app-bg-light.webp'
import { SourceRequestError, deleteSource, getSourceDownloadUrl, listSources, uploadSource } from '../../entities/source/sourcesApi'
import { SpaceRequestError, createSpace, deleteSpace, listSpaces, renameSpace } from '../../entities/space/spacesApi'

function getDashboardRouteState(pathname) {
  const path = pathname.replace(/^\//, '')
  const [section, id] = path.split('/').filter(Boolean)

  if (!section) return { activeView: 'home', selectedSpaceId: '' }
  if (section === 'chat') return { activeView: 'chat', selectedSpaceId: '' }
  if (section === 'sources') return { activeView: 'sources', selectedSpaceId: '' }
  if (['tasks', 'context', 'team', 'role', 'skill'].includes(section)) return { activeView: section, selectedSpaceId: '' }
  if (section === 'spaces' && id) return { activeView: 'space', selectedSpaceId: decodeURIComponent(id) }

  return { activeView: 'home', selectedSpaceId: '' }
}

function getTopBarContent(activeView, selectedSpace, t) {
  if (activeView === 'chat') {
    return {
      showGreetingIcon: false,
      subtitle: t('chat.pageSubtitle'),
      title: t('chat.pageTitle'),
    }
  }

  if (activeView === 'sources') {
    return {
      showGreetingIcon: false,
      subtitle: t('sources.managerDescription'),
      title: t('sources.managerTitle'),
    }
  }

  if (activeView === 'space' && selectedSpace) {
    return {
      showGreetingIcon: false,
      subtitle: selectedSpace.description || t('topBar.subtitle'),
      title: selectedSpace.name,
    }
  }

  return {}
}

export default function DashboardShell({ loading = false, token, onLogout }) {
  const colorScheme = useComputedColorScheme('light')
  const { t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const [spaces, setSpaces] = useState([])
  const [spacesLoading, setSpacesLoading] = useState(true)
  const [spacesError, setSpacesError] = useState('')
  const { activeView, selectedSpaceId } = getDashboardRouteState(location.pathname)
  // 对应 tmp/prd/dashboard/01-shell-layout.md：Shell 只负责稳定页面骨架，背景沿用产品统一视觉。
  const bgImage = colorScheme === 'dark' ? bgDarkImage : bgLightImage
  const selectedSpace = activeView === 'space' ? spaces.find((space) => space.id === selectedSpaceId) || null : null
  const topBarContent = getTopBarContent(activeView, selectedSpace, t)

  useEffect(() => {
    if (!location.pathname.startsWith('/dashboard')) return

    const nextPath = location.pathname.replace(/^\/dashboard\/?/, '/')
    navigate(nextPath === '/' ? '/' : nextPath, { replace: true })
  }, [location.pathname, navigate])

  function handleSpaceAuthError(error, message) {
    if (
      (error instanceof SpaceRequestError || error instanceof SourceRequestError)
      && error.status === 401
    ) {
      notifications.show({
        id: 'spaces-auth-error',
        color: 'red',
        title: t('notifications.authExpiredTitle'),
        message,
      })
      onLogout()
      return true
    }

    return false
  }

  useEffect(() => {
    let ignore = false

    async function loadSpaces() {
      setSpacesLoading(true)
      setSpacesError('')

      try {
        const nextSpaces = await listSpaces(token)
        if (!ignore) setSpaces(nextSpaces)
      } catch (error) {
        if (ignore) return

        if (handleSpaceAuthError(error, t('notifications.authSpaces'))) return

        setSpacesError(t('notifications.spacesLoadFailedTitle'))
        notifications.show({
          id: 'spaces-load-error',
          color: 'red',
          title: t('notifications.spacesLoadFailedTitle'),
          message: t('notifications.spacesLoadFailedMessage'),
        })
      } finally {
        if (!ignore) setSpacesLoading(false)
      }
    }

    loadSpaces()
    return () => {
      ignore = true
    }
  }, [token])

  async function handleCreateSpace(values) {
    try {
      const space = await createSpace(token, values)
      setSpaces((current) => [...current, space])
      navigate(`/spaces/${encodeURIComponent(space.id)}`)
      notifications.show({
        color: 'green',
        title: t('notifications.createSpaceSuccessTitle'),
        message: space.name,
      })
      return space
    } catch (error) {
      if (!handleSpaceAuthError(error, t('notifications.authCreateSpace'))) {
        notifications.show({
          color: 'red',
          title: t('notifications.createSpaceFailedTitle'),
          message: t('notifications.createSpaceFailedMessage'),
        })
      }
      throw error
    }
  }

  async function handleRenameSpace(spaceId, values) {
    try {
      const space = await renameSpace(token, spaceId, values)
      setSpaces((current) => current.map((item) => (item.id === space.id ? space : item)))
      notifications.show({
        color: 'green',
        title: t('notifications.renameSpaceSuccessTitle'),
        message: space.name,
      })
      return space
    } catch (error) {
      if (!handleSpaceAuthError(error, t('notifications.authRenameSpace'))) {
        notifications.show({
          color: 'red',
          title: t('notifications.renameSpaceFailedTitle'),
          message: t('notifications.renameSpaceFailedMessage'),
        })
      }
      throw error
    }
  }

  async function handleDeleteSpace(spaceId) {
    const space = spaces.find((item) => item.id === spaceId)

    try {
      await deleteSpace(token, spaceId)
      setSpaces((current) => current.filter((item) => item.id !== spaceId))
      if (selectedSpaceId === spaceId) {
        navigate('/')
      }
      notifications.show({
        color: 'green',
        title: t('notifications.deleteSpaceSuccessTitle'),
        message: space?.name || 'Space',
      })
    } catch (error) {
      if (!handleSpaceAuthError(error, t('notifications.authDeleteSpace'))) {
        notifications.show({
          color: 'red',
          title: t('notifications.deleteSpaceFailedTitle'),
          message: t('notifications.spacesLoadFailedMessage'),
        })
      }
      throw error
    }
  }

  async function handleUploadSource(file) {
    const notificationId = `source-upload-${Date.now()}`

    notifications.show({
      id: notificationId,
      loading: true,
      title: t('notifications.uploadSourceTitle'),
      message: file.name,
      autoClose: false,
      withCloseButton: false,
    })

    try {
      const source = await uploadSource(token, file)
      console.log('[SOURCE_UPLOAD_SUCCESS]', {
        filename: source?.filename || file?.name,
        cloud_path: source?.relative_path || source?.object_key || null,
        source,
      })
      notifications.update({
        id: notificationId,
        color: 'green',
        loading: false,
        title: t('notifications.uploadSourceSuccessTitle'),
        message: t('notifications.uploadSourceSuccessMessage', { filename: source.filename }),
        autoClose: 3500,
        withCloseButton: true,
      })
      return source
    } catch (error) {
      console.error('[SOURCE_UPLOAD_FAILED] uploadSource request failed', {
        filename: file?.name,
        error,
      })
      if (handleSpaceAuthError(error, t('notifications.authUploadSource'))) {
        notifications.update({
          id: notificationId,
          color: 'red',
          loading: false,
          title: t('notifications.uploadSourceFailedTitle'),
          message: t('notifications.authExpiredMessage'),
          autoClose: 3500,
          withCloseButton: true,
        })
      } else {
        notifications.update({
          id: notificationId,
          color: 'red',
          loading: false,
          title: t('notifications.uploadSourceFailedTitle'),
          message: t('notifications.spacesLoadFailedMessage'),
          autoClose: 3500,
          withCloseButton: true,
        })
      }
      throw error
    }
  }

  async function handleListSources() {
    try {
      return await listSources(token)
    } catch (error) {
      if (!handleSpaceAuthError(error, t('notifications.authListSources'))) {
        notifications.show({
          color: 'red',
          title: t('notifications.sourceListFailedTitle'),
          message: t('notifications.spacesLoadFailedMessage'),
        })
      }
      throw error
    }
  }

  async function handleDownloadSource(source) {
    const payload = await getSourceDownloadUrl(token, source.id)
    window.open(payload.url, '_blank', 'noopener,noreferrer')
  }

  async function handlePreviewSource(source) {
    const payload = await getSourceDownloadUrl(token, source.id)
    window.open(payload.url, '_blank', 'noopener,noreferrer')
  }

  async function handleDownloadSources(selectedSources) {
    for (const source of selectedSources) {
      await handleDownloadSource(source)
    }
  }

  async function handleDeleteSource(source) {
    await deleteSource(token, source.id)
  }

  async function handleDeleteSources(selectedSources) {
    for (const source of selectedSources) {
      await handleDeleteSource(source)
    }
  }

  return (
    <Box className="grid h-screen w-screen grid-cols-[var(--dashboard-sidebar-width)_minmax(0,1fr)] overflow-hidden bg-dashboard-pageBg bg-cover bg-center bg-no-repeat text-dashboard-text [background-blend-mode:var(--app-background-blend-mode)] max-[1280px]:grid-cols-[80px_minmax(0,1fr)] max-[1024px]:grid-cols-[68px_minmax(0,1fr)]" style={{ backgroundImage: `url(${bgImage})` }}>
      <Sidebar
        activeView={activeView}
        spaces={spaces}
        spacesError={spacesError}
        spacesLoading={spacesLoading}
        selectedSpaceId={selectedSpaceId}
        onCreateSpace={handleCreateSpace}
        onDeleteSpace={handleDeleteSpace}
        onLogout={onLogout}
        onRenameSpace={handleRenameSpace}
        onSelectSources={() => navigate('/sources')}
        onSelectSystem={(viewId) => {
          navigate(`/${viewId}`)
        }}
        onSelectHome={(viewId = 'home') => navigate(viewId === 'home' ? '/' : `/${viewId}`)}
        onSelectSpace={(spaceId) => {
          navigate(`/spaces/${encodeURIComponent(spaceId)}`)
        }}
      />
      <main className="grid h-screen min-w-0 grid-rows-[var(--dashboard-topbar-height)_minmax(0,1fr)]">
        <TopBar {...topBarContent} />
        <Workspace
          activeView={activeView}
          loading={loading}
          spaces={spaces}
          selectedSpace={selectedSpace}
          token={token}
          onBackHome={() => navigate('/')}
          onListSources={handleListSources}
          onDownloadSource={handleDownloadSource}
          onDownloadSources={handleDownloadSources}
          onPreviewSource={handlePreviewSource}
          onDeleteSource={handleDeleteSource}
          onDeleteSources={handleDeleteSources}
          onUploadSource={handleUploadSource}
        />
      </main>
    </Box>
  )
}
