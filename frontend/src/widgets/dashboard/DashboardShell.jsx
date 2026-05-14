import { useEffect, useState } from 'react'
import { Box, useComputedColorScheme } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import Sidebar from './Sidebar'
import TopBar from './TopBar'
import Workspace from './Workspace'
import bgDarkImage from '../../assets/app-bg-dark.webp'
import bgLightImage from '../../assets/app-bg-light.webp'
import { SpaceRequestError, createSpace, listSpaces } from '../../entities/space/spacesApi'
import styles from './DashboardShell.module.css'

export default function DashboardShell({ loading = false, token, onLogout }) {
  const colorScheme = useComputedColorScheme('light')
  const [spaces, setSpaces] = useState([])
  const [spacesLoading, setSpacesLoading] = useState(true)
  const [spacesError, setSpacesError] = useState('')
  const [selectedSpaceId, setSelectedSpaceId] = useState('')
  // 对应 tmp/prd/dashboard/01-shell-layout.md：Shell 只负责稳定页面骨架，背景沿用产品统一视觉。
  const bgImage = colorScheme === 'dark' ? bgDarkImage : bgLightImage
  const selectedSpace = spaces.find((space) => space.id === selectedSpaceId) || null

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

        if (error instanceof SpaceRequestError && error.status === 401) {
          notifications.show({
            id: 'spaces-auth-error',
            color: 'red',
            title: '登录已失效',
            message: '请重新登录后再查看 Spaces。',
          })
          onLogout()
          return
        }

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
      if (error instanceof SpaceRequestError && error.status === 401) {
        notifications.show({
          id: 'spaces-create-auth-error',
          color: 'red',
          title: '登录已失效',
          message: '请重新登录后再创建 Space。',
        })
        onLogout()
      } else {
        notifications.show({
          color: 'red',
          title: 'Space 创建失败',
          message: '请检查输入后重试。',
        })
      }
      throw error
    }
  }

  return (
    <Box className={styles.shell} style={{ backgroundImage: `url(${bgImage})` }}>
      <Sidebar
        activeView={selectedSpace ? 'space' : 'home'}
        spaces={spaces}
        spacesError={spacesError}
        spacesLoading={spacesLoading}
        selectedSpaceId={selectedSpaceId}
        onCreateSpace={handleCreateSpace}
        onLogout={onLogout}
        onSelectHome={() => setSelectedSpaceId('')}
        onSelectSpace={setSelectedSpaceId}
      />
      <main className={styles.mainArea}>
        <TopBar />
        <Workspace loading={loading} selectedSpace={selectedSpace} onBackHome={() => setSelectedSpaceId('')} />
      </main>
    </Box>
  )
}
