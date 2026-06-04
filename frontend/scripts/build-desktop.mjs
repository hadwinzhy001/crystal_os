import { spawnSync } from 'node:child_process'
import { getDesktopApiBase, validateDesktopEnv } from './check-desktop-env.mjs'

validateDesktopEnv()

const apiBase = getDesktopApiBase()
const result = spawnSync('pnpm', ['exec', 'vite', 'build', '--mode', 'desktop'], {
  env: {
    ...process.env,
    VITE_API_BASE: apiBase,
  },
  shell: process.platform === 'win32',
  stdio: 'inherit',
})

process.exit(result.status ?? 1)
