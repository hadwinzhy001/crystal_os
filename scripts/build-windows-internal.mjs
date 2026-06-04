import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const frontendDir = resolve(rootDir, 'frontend')
const releaseDir = resolve(rootDir, 'release')
const defaultApiBase = 'http://10.89.1.69:8000'
const apiBase = process.env.VITE_API_BASE || process.env.DESKTOP_API_BASE || defaultApiBase
const appVersion = process.env.DESKTOP_APP_VERSION || '0.1.0'
const now = new Date()
const buildTime = [
  now.getFullYear(),
  String(now.getMonth() + 1).padStart(2, '0'),
  String(now.getDate()).padStart(2, '0'),
  '-',
  String(now.getHours()).padStart(2, '0'),
  String(now.getMinutes()).padStart(2, '0'),
].join('')

const targetAliases = {
  amd: 'x86_64-pc-windows-msvc',
  amd64: 'x86_64-pc-windows-msvc',
  x64: 'x86_64-pc-windows-msvc',
  arm: 'aarch64-pc-windows-msvc',
  arm64: 'aarch64-pc-windows-msvc',
  aarch64: 'aarch64-pc-windows-msvc',
}

const targetLabels = {
  'x86_64-pc-windows-msvc': 'amd64',
  'aarch64-pc-windows-msvc': 'arm64',
}

const requestedArch = process.argv[2] || 'amd64'
const target = targetAliases[requestedArch] || requestedArch

const env = {
  ...process.env,
  VITE_API_BASE: apiBase,
  DESKTOP_API_BASE: apiBase,
}

function run(command, args) {
  console.log(`Running: ${command} ${args.join(' ')}`)

  const result = spawnSync(command, args, {
    cwd: frontendDir,
    env,
    shell: process.platform === 'win32',
    stdio: 'inherit',
  })

  if (result.error) {
    console.error(`Failed to run "${command}": ${result.error.message}`)
    process.exit(1)
  }

  if (result.status !== 0) {
    process.exit(result.status ?? 1)
  }
}

function copyArtifacts(target) {
  const sourceDir = resolve(frontendDir, 'src-tauri', 'target', target, 'release', 'bundle', 'msi')
  if (!existsSync(sourceDir)) {
    console.error(`MSI output directory not found: ${sourceDir}`)
    process.exit(1)
  }

  mkdirSync(releaseDir, { recursive: true })

  const artifacts = readdirSync(sourceDir).filter((file) => extname(file) === '.msi')
  if (artifacts.length === 0) {
    console.error(`No MSI artifacts found in ${sourceDir}`)
    process.exit(1)
  }

  for (const artifact of artifacts) {
    const arch = targetLabels[target] || target
    const destinationName = `Crystal-OS-${appVersion}-${buildTime}-windows-${arch}.msi`
    const destination = join(releaseDir, destinationName)
    copyFileSync(join(sourceDir, artifact), destination)
    console.log(`Copied ${destination}`)
  }
}

console.log(`Building Crystal OS Windows MSI with VITE_API_BASE=${apiBase}`)
console.log(`\n==> Building Windows target ${target}`)

run('rustup', ['target', 'add', target])
run('pnpm', ['exec', 'tauri', 'build', '--bundles', 'msi', '--target', target])
copyArtifacts(target)
