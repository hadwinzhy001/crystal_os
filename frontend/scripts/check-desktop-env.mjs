import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const envFiles = ['.env.desktop.local', '.env.desktop']

export function readEnvValue(name) {
  if (process.env[name]) {
    return process.env[name]
  }

  for (const file of envFiles) {
    const path = resolve(process.cwd(), file)
    if (!existsSync(path)) {
      continue
    }

    const lines = readFileSync(path, 'utf8').split(/\r?\n/)
    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) {
        continue
      }

      const separator = trimmed.indexOf('=')
      if (separator === -1) {
        continue
      }

      const key = trimmed.slice(0, separator).trim()
      if (key !== name) {
        continue
      }

      return trimmed.slice(separator + 1).trim().replace(/^['"]|['"]$/g, '')
    }
  }

  return ''
}

export function getDesktopApiBase() {
  return readEnvValue('VITE_API_BASE') || readEnvValue('DESKTOP_API_BASE')
}

export function validateDesktopEnv() {
  const apiBase = getDesktopApiBase()

  if (!apiBase) {
    console.error('VITE_API_BASE is required for desktop builds. Set it in frontend/.env.desktop, VITE_API_BASE, or DESKTOP_API_BASE.')
    process.exit(1)
  }

  if (!/^https?:\/\/[^ ]+$/.test(apiBase)) {
    console.error(`VITE_API_BASE must be an absolute http(s) URL. Received: ${apiBase}`)
    process.exit(1)
  }

  return apiBase
}

const isMain = process.argv[1] === fileURLToPath(import.meta.url)

if (isMain) {
  validateDesktopEnv()
}
