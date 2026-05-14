import { useEffect, useState } from 'react'
import { Box, useComputedColorScheme } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import Sidebar from './Sidebar'
import TopBar from './TopBar'
import Workspace from './Workspace'
import bgDarkImage from '../../assets/app-bg-dark.webp'
import bgLightImage from '../../assets/app-bg-light.webp'
import { InputRequestError, listInputs, uploadInput } from '../../entities/input/inputsApi'
import { SpaceRequestError, createSpace, deleteSpace, listSpaces, renameSpace } from '../../entities/space/spacesApi'

export default function DashboardShell({ loading = false, token, onLogout }) {
  const colorScheme = useComputedColorScheme('light')
  const [spaces, setSpaces] = useState([])
  const [spacesLoading, setSpacesLoading] = useState(true)
  const [spacesError, setSpacesError] = useState('')
  const [selectedSpaceId, setSelectedSpaceId] = useState('')
  const [activeView, setActiveView] = useState('home')
  // 对应 tmp/prd/dashboard/01-shell-layout.md：Shell 只负责稳定页面骨架，背景沿用产品统一视觉。
  const bgImage = colorScheme === 'dark' ? bgDarkImage : bgLightImage
  const selectedSpace = activeView === 'space' ? spaces.find((space) => space.id === selectedSpaceId) || null : null

  function handleSpaceAuthError(error, message) {
    if (
      (error instanceof SpaceRequestError || error instanceof InputRequestError)
      && error.status === 401
    ) {
      notifications.show({
        id: 'spaces-auth-error',
        color: 'red',
        title: '登录已失效',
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

        if (handleSpaceAuthError(error, '请重新登录后再查看 Spaces。')) return

        setSpacesError('Space 加载失败')
        notifications.show({
          id: 'spaces-load-error',
          color: 'red',
          title: 'Space 加载失败',
          message: '请稍后重试。',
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
      setSelectedSpaceId(space.id)
      notifications.show({
        color: 'green',
        title: 'Space 已创建',
        message: space.name,
      })
      return space
    } catch (error) {
      if (!handleSpaceAuthError(error, '请重新登录后再创建 Space。')) {
        notifications.show({
          color: 'red',
          title: 'Space 创建失败',
          message: '请检查输入后重试。',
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
        title: 'Space 已重命名',
        message: space.name,
      })
      return space
    } catch (error) {
      if (!handleSpaceAuthError(error, '请重新登录后再重命名 Space。')) {
        notifications.show({
          color: 'red',
          title: 'Space 重命名失败',
          message: '请检查名称后重试。',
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
        setSelectedSpaceId('')
        setActiveView('home')
      }
      notifications.show({
        color: 'green',
        title: 'Space 已删除',
        message: space?.name || 'Space',
      })
    } catch (error) {
      if (!handleSpaceAuthError(error, '请重新登录后再删除 Space。')) {
        notifications.show({
          color: 'red',
          title: 'Space 删除失败',
          message: '请稍后重试。',
        })
      }
      throw error
    }
  }

  async function handleUploadInput(file) {
    const notificationId = `input-upload-${Date.now()}`

    notifications.show({
      id: notificationId,
      loading: true,
      title: '正在上传 Input',
      message: file.name,
      autoClose: false,
      withCloseButton: false,
    })

    try {
      const input = await uploadInput(token, file)
      notifications.update({
        id: notificationId,
        color: 'green',
        loading: false,
        title: 'Input 上传完成',
        message: `${input.filename} 已保存到 workspace/sources。`,
        autoClose: 3500,
        withCloseButton: true,
      })
      return input
    } catch (error) {
      if (handleSpaceAuthError(error, '请重新登录后再上传 Input。')) {
        notifications.update({
          id: notificationId,
          color: 'red',
          loading: false,
          title: 'Input 上传失败',
          message: '登录已失效。',
          autoClose: 3500,
          withCloseButton: true,
        })
      } else {
        notifications.update({
          id: notificationId,
          color: 'red',
          loading: false,
          title: 'Input 上传失败',
          message: '请稍后重试。',
          autoClose: 3500,
          withCloseButton: true,
        })
      }
      throw error
    }
  }

  async function handleListInputs() {
    try {
      return await listInputs(token)
    } catch (error) {
      if (!handleSpaceAuthError(error, '请重新登录后再查看 Inputs。')) {
        notifications.show({
          color: 'red',
          title: 'Input 列表加载失败',
          message: '请稍后重试。',
        })
      }
      throw error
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
        onSelectAddInput={() => {
          setSelectedSpaceId('')
          setActiveView('add-input')
        }}
        onSelectSystem={(viewId) => {
          setSelectedSpaceId('')
          setActiveView(viewId)
        }}
        onSelectHome={() => {
          setSelectedSpaceId('')
          setActiveView('home')
        }}
        onSelectSpace={(spaceId) => {
          setSelectedSpaceId(spaceId)
          setActiveView('space')
        }}
      />
      <main className="grid h-screen min-w-0 grid-rows-[var(--dashboard-topbar-height)_minmax(0,1fr)]">
        <TopBar />
        <Workspace
          activeView={activeView}
          loading={loading}
          selectedSpace={selectedSpace}
          onBackHome={() => {
            setSelectedSpaceId('')
            setActiveView('home')
          }}
          onListInputs={handleListInputs}
          onUploadInput={handleUploadInput}
        />
      </main>
    </Box>
  )
}
