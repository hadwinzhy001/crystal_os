import { Card, Stack, Text, Title } from '@mantine/core'
import LoginForm from '../features/auth/LoginForm'
import bgImage from '../assets/login-bg.webp'
import logoImage from '../assets/login-logo.webp'
import styles from './LoginPage.module.css'

export default function LoginPage({ onAuthenticated }) {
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
