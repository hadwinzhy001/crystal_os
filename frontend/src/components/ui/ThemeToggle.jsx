import { ActionIcon, Tooltip, useMantineColorScheme, useComputedColorScheme } from '@mantine/core'
import { IconMoon, IconSun } from '@tabler/icons-react'
import styles from './ThemeToggle.module.css'

export default function ThemeToggle() {
  const { setColorScheme } = useMantineColorScheme()
  const computedColorScheme = useComputedColorScheme('light')
  // Read the computed scheme so the button respects system/default theme resolution.
  const isDark = computedColorScheme === 'dark'

  function toggleTheme() {
    setColorScheme(isDark ? 'light' : 'dark')
  }

  return (
    <Tooltip label={isDark ? 'Light mode' : 'Dark mode'} position="bottom">
      <ActionIcon
        className={styles.toggle}
        variant="subtle"
        aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        onClick={toggleTheme}
      >
        {isDark ? <IconSun size={18} stroke={1.8} /> : <IconMoon size={18} stroke={1.8} />}
      </ActionIcon>
    </Tooltip>
  )
}
