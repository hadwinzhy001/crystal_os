import { useState } from 'react'
import { Anchor, Button, Divider, PasswordInput, TextInput } from '@mantine/core'
import { EyeIcon, EyeOffIcon, LockIcon, MailIcon } from '../../components/icons'
import { login } from './authApi'
import styles from './LoginForm.module.css'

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
        leftSection={<MailIcon />}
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
        leftSection={<LockIcon />}
        leftSectionPointerEvents="none"
        classNames={{
          ...fieldClassNames,
          innerInput: styles.passwordInnerInput,
          visibilityToggle: styles.passwordToggle,
        }}
        visibilityToggleButtonProps={{ 'aria-label': 'Toggle password visibility' }}
        visibilityToggleIcon={({ reveal }) => (reveal ? <EyeOffIcon /> : <EyeIcon />)}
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

      <Button className={styles.secondaryButton} type="button" fullWidth variant="outline">
        Create account
      </Button>
    </form>
  )
}
