import { useState } from 'react'
import { Anchor, Button, Divider, PasswordInput, TextInput } from '@mantine/core'
import { IconEye, IconEyeOff, IconLock, IconMail } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { authText } from '../../shared/ui/uiTokens'
import { login } from './authApi'

// 保证本地快速响应时按钮 loading 不会一闪而过。
const MIN_LOADING_MS = 500

const fieldClassNames = {
  label: `mb-2 ${authText.label}`,
  input: `h-[var(--size-control-height)] rounded-[var(--radius-control)] border border-[var(--color-border-soft)] bg-[var(--surface-input)] ${authText.input} shadow-none backdrop-blur-[12px] placeholder:text-[var(--color-placeholder)] focus:border-[var(--color-brand-primary)]`,
  section: 'w-11 text-[var(--color-icon-muted)]',
}

function getLoginErrorMessage(error, t) {
  if (error.message === 'INVALID_CREDENTIALS') {
    return t('auth.invalidCredentials')
  }

  return t('auth.networkError')
}

export default function LoginForm({ onAuthenticated }) {
  // TODO: 默认账号仅用于本地演示，对外开放登录页前需要移除。
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('1234abcd')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { t } = useTranslation()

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
      setError(getLoginErrorMessage(loginError, t))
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

      <Button
        className={`mt-1 h-[var(--size-control-height)] rounded-[var(--radius-control)] ${authText.button} [background:var(--gradient-primary)] [box-shadow:var(--shadow-primary-button)]`}
        type="submit"
        fullWidth
        loading={loading}
        loaderProps={{ type: 'oval' }}
      >
        {t('auth.signIn')}
      </Button>

      <Anchor className={`mt-[-2px] text-center ${authText.link}`} href="#" underline="never">
        {t('auth.forgotPassword')}
      </Anchor>

      <Divider className={`my-5 border-[var(--color-divider)] ${authText.divider} opacity-70`} label={t('auth.divider')} labelPosition="center" />

      {/* TODO: 注册流程完成后再接入账号创建。 */}
      <Button className={`h-[var(--size-control-height)] rounded-[var(--radius-control)] border border-[var(--color-border-soft)] bg-transparent ${authText.secondaryButton}`} type="button" fullWidth variant="outline">
        {t('auth.createAccount')}
      </Button>
    </form>
  )
}
