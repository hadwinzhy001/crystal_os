import { ActionIcon, Tooltip, useMantineColorScheme, useComputedColorScheme } from '@mantine/core'
import { IconMoon, IconSun } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { globalInteraction } from './uiTokens'

export default function ThemeToggle() {
  const { setColorScheme } = useMantineColorScheme()
  const computedColorScheme = useComputedColorScheme('light')
  const { t } = useTranslation()
  // 读取计算后的主题，确保按钮状态跟随系统/默认主题解析结果。
  const isDark = computedColorScheme === 'dark'

  function toggleTheme() {
    setColorScheme(isDark ? 'light' : 'dark')
  }

  return (
    <Tooltip label={isDark ? t('theme.lightMode') : t('theme.darkMode')} position="bottom">
      <ActionIcon
        className={`h-[38px] w-[38px] rounded-[10px] text-dashboard-iconMuted ${globalInteraction.iconButton}`}
        variant="subtle"
        aria-label={isDark ? t('theme.switchToLight') : t('theme.switchToDark')}
        onClick={toggleTheme}
      >
        {isDark ? <IconSun size={18} stroke={1.8} /> : <IconMoon size={18} stroke={1.8} />}
      </ActionIcon>
    </Tooltip>
  )
}
