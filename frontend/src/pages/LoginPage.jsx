import { Card, Stack, Text, Title, useComputedColorScheme } from '@mantine/core'
import LoginForm from '../features/auth/LoginForm'
import bgDarkImage from '../assets/app-bg-dark.webp'
import bgLightImage from '../assets/app-bg-light.webp'
import logoImage from '../assets/login-logo.webp'
import styles from './LoginPage.module.css'

export default function LoginPage({ onAuthenticated }) {
  const colorScheme = useComputedColorScheme('light')
  // 登录页背景跟随当前主题切换，避免为明暗主题维护两套页面结构。
  const bgImage = colorScheme === 'dark' ? bgDarkImage : bgLightImage

  return (
    <main className={styles.page} style={{ backgroundImage: `url(${bgImage})` }}>
      <Card component="section" className={styles.card} radius="md" shadow="none">
        <Stack gap={0} align="stretch">
          <img src={logoImage} alt="Crystal OS" className={styles.logo} />
          <Title order={1} className={styles.title}>Welcome Back</Title>
          <Text className={styles.subtitle}>Please sign in to continue</Text>

          <LoginForm onAuthenticated={onAuthenticated} />
        </Stack>
      </Card>
    </main>
  )
}
