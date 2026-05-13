import { Card, Stack, Text, Title, useComputedColorScheme } from '@mantine/core'
import LoginForm from '../features/auth/LoginForm'
import bgDarkImage from '../assets/app-bg-dark.webp'
import bgLightImage from '../assets/app-bg-light.webp'
import logoImage from '../assets/login-logo.webp'
import styles from './LoginPage.module.css'

export default function LoginPage({ onAuthenticated }) {
  const colorScheme = useComputedColorScheme('light')
  // Match the auth background to the active color scheme without duplicating page markup.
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
