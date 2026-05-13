import { useState } from 'react'
import { Anchor, Button, Divider, PasswordInput, TextInput } from '@mantine/core'
import { IconEye, IconEyeOff, IconLock, IconMail } from '@tabler/icons-react'
import { login } from './authApi'
import styles from './LoginForm.module.css'

// 保证本地快速响应时按钮 loading 不会一闪而过。
const MIN_LOADING_MS = 500

const fieldClassNames = {
  label: styles.fieldLabel,
  input: styles.input,
  section: styles.inputSection,
}

function getLoginErrorMessage(error) {
  if (error.message === 'INVALID_CREDENTIALS') {
    return '用户名或密码错误'
  }

  return '网络异常，请稍后再试'
}

export default function LoginForm({ onAuthenticated }) {
  // TODO: 默认账号仅用于本地演示，对外开放登录页前需要移除。
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('1234abcd')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)

    const startAt = Date.now()

    try {
      const data = await login({ username, password })
      // TODO: 后续替换为更安全的会话/token 存储策略。
      localStorage.setItem('token', data.access_token)
      onAuthenticated(data.access_token)
    } catch (loginError) {
      setError(getLoginErrorMessage(loginError))
    } finally {
      const remain = Math.max(0, MIN_LOADING_MS - (Date.now() - startAt))
      if (remain > 0) await new Promise((resolve) => setTimeout(resolve, remain))
      setLoading(false)
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <TextInput
        label="Email"
        placeholder="Email"
        value={username}
        disabled={loading}
        leftSection={<IconMail size={18} stroke={1.8} />}
        leftSectionPointerEvents="none"
        classNames={fieldClassNames}
        onChange={(event) => setUsername(event.currentTarget.value)}
      />

      <PasswordInput
        label="Password"
        placeholder="Password"
        value={password}
        disabled={loading}
        error={error || undefined}
        leftSection={<IconLock size={18} stroke={1.8} />}
        leftSectionPointerEvents="none"
        classNames={{
          ...fieldClassNames,
          innerInput: styles.passwordInnerInput,
          visibilityToggle: styles.passwordToggle,
        }}
        visibilityToggleButtonProps={{ 'aria-label': 'Toggle password visibility' }}
        visibilityToggleIcon={({ reveal }) => (
          reveal ? <IconEyeOff size={18} stroke={1.8} /> : <IconEye size={18} stroke={1.8} />
        )}
        onChange={(event) => setPassword(event.currentTarget.value)}
      />

      <Button
        className={styles.primaryButton}
        type="submit"
        fullWidth
        loading={loading}
        loaderProps={{ type: 'oval' }}
      >
        Sign In
      </Button>

      <Anchor className={styles.link} href="#" underline="never">
        Forgot password?
      </Anchor>

      <Divider className={styles.divider} label="or" labelPosition="center" />

      {/* TODO: 注册流程完成后再接入账号创建。 */}
      <Button className={styles.secondaryButton} type="button" fullWidth variant="outline">
        Create account
      </Button>
    </form>
  )
}
