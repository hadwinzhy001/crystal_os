import { ActionIcon, Tooltip, useMantineColorScheme, useComputedColorScheme } from '@mantine/core'
import { MoonIcon, SunIcon } from '../icons'
import styles from './ThemeToggle.module.css'

export default function ThemeToggle() {
  const { setColorScheme } = useMantineColorScheme()
  const computedColorScheme = useComputedColorScheme('light')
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
        {isDark ? <SunIcon /> : <MoonIcon />}
      </ActionIcon>
    </Tooltip>
  )
}
