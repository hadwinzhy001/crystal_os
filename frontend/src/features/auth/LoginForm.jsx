import { useState } from 'react'
import { Anchor, Button, Divider, PasswordInput, TextInput } from '@mantine/core'
import { IconEye, IconEyeOff, IconLock, IconMail } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { authText } from '../../shared/ui/uiTokens'
import { login, register } from './authApi'

// 保证本地快速响应时按钮 loading 不会一闪而过。
const MIN_LOADING_MS = 500

const fieldClassNames = {
  label: `mb-2 ${authText.label}`,
  input: `h-[var(--size-control-height)] rounded-[var(--radius-control)] border border-[var(--color-border-soft)] bg-[var(--surface-input)] ${authText.input} shadow-none backdrop-blur-[12px] placeholder:text-[var(--color-placeholder)] focus:border-[var(--color-brand-primary)]`,
  section: 'w-11 text-[var(--color-icon-muted)]',
}

function getAuthErrorMessage(error, t, mode) {
  if (error.message === 'USERNAME_EXISTS') {
    return t('auth.usernameExists')
  }
  if (error.message === 'INVALID_CREDENTIALS') {
    return t('auth.invalidCredentials')
  }
  if (error.message === 'REGISTER_FAILED') {
    return t('auth.registerFailed')
  }

  return mode === 'register' ? t('auth.registerFailed') : t('auth.networkError')
}

export default function LoginForm({ onAuthenticated, onModeChange }) {
  // TODO: 默认账号仅用于本地演示，对外开放登录页前需要移除。
  const [mode, setMode] = useState('login')
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('1234abcd')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { t } = useTranslation()
  const isRegister = mode === 'register'

  function switchMode(nextMode) {
    setMode(nextMode)
    onModeChange?.(nextMode)
    setError('')
    setConfirmPassword('')
    if (nextMode === 'register' && username === 'admin') {
      setUsername('')
      setPassword('')
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (isRegister && password !== confirmPassword) {
      setError(t('auth.passwordMismatch'))
      return
    }

    setLoading(true)

    const startAt = Date.now()

    try {
      const data = isRegister ? await register({ username, password }) : await login({ username, password })
      // TODO: 后续替换为更安全的会话/token 存储策略。
      localStorage.setItem('token', data.access_token)
      onAuthenticated(data.access_token)
    } catch (authError) {
      setError(getAuthErrorMessage(authError, t, mode))
    } finally {
      const remain = Math.max(0, MIN_LOADING_MS - (Date.now() - startAt))
      if (remain > 0) await new Promise((resolve) => setTimeout(resolve, remain))
      setLoading(false)
    }
  }

  return (
    <form className="grid gap-4" onSubmit={handleSubmit}>
      <TextInput
        label={t('auth.email')}
        placeholder={t('auth.email')}
        value={username}
        disabled={loading}
        leftSection={<IconMail size={18} stroke={1.8} />}
        leftSectionPointerEvents="none"
        classNames={fieldClassNames}
        onChange={(event) => setUsername(event.currentTarget.value)}
      />

      <PasswordInput
        label={t('auth.password')}
        placeholder={t('auth.password')}
        value={password}
        disabled={loading}
        error={error || undefined}
        leftSection={<IconLock size={18} stroke={1.8} />}
        leftSectionPointerEvents="none"
        classNames={{
          ...fieldClassNames,
          innerInput: 'placeholder:text-[var(--color-placeholder)]',
          visibilityToggle: 'text-[var(--color-icon-muted)] hover:bg-transparent',
        }}
        visibilityToggleButtonProps={{ 'aria-label': t('auth.togglePassword') }}
        visibilityToggleIcon={({ reveal }) => (
          reveal ? <IconEyeOff size={18} stroke={1.8} /> : <IconEye size={18} stroke={1.8} />
        )}
        onChange={(event) => setPassword(event.currentTarget.value)}
      />

      {isRegister ? (
        <PasswordInput
          label={t('auth.confirmPassword')}
          placeholder={t('auth.confirmPassword')}
          value={confirmPassword}
          disabled={loading}
          error={error || undefined}
          leftSection={<IconLock size={18} stroke={1.8} />}
          leftSectionPointerEvents="none"
          classNames={{
            ...fieldClassNames,
            innerInput: 'placeholder:text-[var(--color-placeholder)]',
            visibilityToggle: 'text-[var(--color-icon-muted)] hover:bg-transparent',
          }}
          visibilityToggleButtonProps={{ 'aria-label': t('auth.togglePassword') }}
          visibilityToggleIcon={({ reveal }) => (
            reveal ? <IconEyeOff size={18} stroke={1.8} /> : <IconEye size={18} stroke={1.8} />
          )}
          onChange={(event) => setConfirmPassword(event.currentTarget.value)}
        />
      ) : null}

      <Button
        className={`mt-1 h-[var(--size-control-height)] rounded-[var(--radius-control)] ${authText.button} [background:var(--gradient-primary)] [box-shadow:var(--shadow-primary-button)]`}
        type="submit"
        fullWidth
        loading={loading}
        loaderProps={{ type: 'oval' }}
      >
        {isRegister ? t('auth.createAccount') : t('auth.signIn')}
      </Button>

      {!isRegister ? (
        <Anchor className={`mt-[-2px] text-center ${authText.link}`} href="#" underline="never">
          {t('auth.forgotPassword')}
        </Anchor>
      ) : null}

      <Divider className={`my-5 border-[var(--color-divider)] ${authText.divider} opacity-70`} label={t('auth.divider')} labelPosition="center" />

      <Button
        className={`h-[var(--size-control-height)] rounded-[var(--radius-control)] border border-[var(--color-border-soft)] bg-transparent ${authText.secondaryButton}`}
        type="button"
        fullWidth
        variant="outline"
        onClick={() => switchMode(isRegister ? 'login' : 'register')}
      >
        {isRegister ? t('auth.backToSignIn') : t('auth.createAccount')}
      </Button>
    </form>
  )
}
