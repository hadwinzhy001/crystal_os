import { useState } from 'react'
import { Button, Card, Text, Title } from '@mantine/core'
import LoginPage from './pages/LoginPage'
import bgImage from './assets/login-bg.webp'
import pageStyles from './pages/LoginPage.module.css'
import formStyles from './features/auth/LoginForm.module.css'

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || '')

  function logout() {
    localStorage.removeItem('token')
    setToken('')
  }

  if (!token) {
    return <LoginPage onAuthenticated={setToken} />
  }

  return (
    <main className={pageStyles.page} style={{ backgroundImage: `url(${bgImage})` }}>
      <Card component="section" className={pageStyles.card} radius="xl" shadow="xl">
        <Title order={1} className={pageStyles.title}>Hello World</Title>
        <Text className={pageStyles.subtitle}>欢迎进入 Crystal OS MVP</Text>
        <Button className={formStyles.secondaryButton} type="button" fullWidth variant="outline" onClick={logout}>
          退出登录
        </Button>
      </Card>
    </main>
  )
}
