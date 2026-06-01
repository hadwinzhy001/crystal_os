import { useState } from 'react'
import { Box, Card, Stack, Text, Title, useComputedColorScheme } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import LoginForm from '../features/auth/LoginForm'
import bgDarkImage from '../assets/app-bg-dark.webp'
import bgLightImage from '../assets/app-bg-light.webp'
import logoImage from '../assets/crystal-logo.svg'
import ThemeToggle from '../shared/ui/ThemeToggle'
import { authText } from '../shared/ui/uiTokens'

export default function LoginPage({ onAuthenticated }) {
  const [authMode, setAuthMode] = useState('login')
  const colorScheme = useComputedColorScheme('light')
  const { t } = useTranslation()
  // 登录页背景跟随当前主题切换，避免为明暗主题维护两套页面结构。
  const bgImage = colorScheme === 'dark' ? bgDarkImage : bgLightImage

  return (
    <main className="flex min-h-screen min-w-80 items-center justify-center bg-cover bg-center bg-no-repeat px-5 py-8" style={{ backgroundImage: `url(${bgImage})` }}>
      <Box className="fixed right-4 top-4 z-10">
        <ThemeToggle />
      </Box>
      <Card component="section" className="w-[min(var(--size-login-card-width),calc(100vw-40px))] rounded-[18px] border border-[var(--surface-glass-border)] bg-[var(--surface-glass)] px-8 py-9 shadow-[var(--shadow-glass-card)] backdrop-blur-[22px]" radius="md" shadow="none">
        <Stack gap={0} align="stretch">
          <img src={logoImage} alt="Crystal OS" className="mx-auto mb-8 block h-[74px] w-auto object-contain" />
          <Title order={1} className={`m-0 text-center ${authText.title}`}>{t(authMode === 'register' ? 'auth.registerTitle' : 'auth.title')}</Title>
          <Text className={`mb-7 mt-2 text-center ${authText.subtitle}`}>{t(authMode === 'register' ? 'auth.registerSubtitle' : 'auth.subtitle')}</Text>

          <LoginForm onAuthenticated={onAuthenticated} onModeChange={setAuthMode} />
        </Stack>
      </Card>
    </main>
  )
}
