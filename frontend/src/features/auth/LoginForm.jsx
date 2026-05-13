import { useState } from 'react'
import { Anchor, Button, Divider, PasswordInput, TextInput } from '@mantine/core'
import { IconEye, IconEyeOff, IconLock, IconMail } from '@tabler/icons-react'
import { login } from './authApi'
import styles from './LoginForm.module.css'

// Keep the button spinner visible long enough to avoid a flash on very fast local auth responses.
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
  // TODO: Remove default credentials before exposing this login screen outside local demos.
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
      // TODO: Replace localStorage with a secure session/token storage strategy.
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

      {/* TODO: Connect account creation once the registration flow exists. */}
      <Button className={styles.secondaryButton} type="button" fullWidth variant="outline">
        Create account
      </Button>
    </form>
  )
}
