import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs'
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
  arm: 'aarch64-apple-darwin',
  arm64: 'aarch64-apple-darwin',
  aarch64: 'aarch64-apple-darwin',
  amd: 'x86_64-apple-darwin',
  amd64: 'x86_64-apple-darwin',
  x64: 'x86_64-apple-darwin',
  intel: 'x86_64-apple-darwin',
}

const targetLabels = {
  'aarch64-apple-darwin': 'arm64',
  'x86_64-apple-darwin': 'amd64',
}

const args = process.argv.slice(2)
const requestedTargets = args.length === 0 || args.includes('all')
  ? ['aarch64-apple-darwin', 'x86_64-apple-darwin']
  : args.map((arch) => targetAliases[arch] || arch)

const env = {
  ...process.env,
  VITE_API_BASE: apiBase,
  DESKTOP_API_BASE: apiBase,
}

function logDirectory(path, label) {
  console.log(`\n==> ${label}: ${path}`)

  if (!existsSync(path)) {
    console.log('Directory does not exist.')
    return
  }

  const entries = readdirSync(path)
  if (entries.length === 0) {
    console.log('Directory is empty.')
    return
  }

  for (const entry of entries) {
    const fullPath = join(path, entry)
    const stats = statSync(fullPath)
    const type = stats.isDirectory() ? 'dir ' : 'file'
    console.log(`${type} ${String(stats.size).padStart(10)} ${entry}`)
  }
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
  const sourceDir = resolve(frontendDir, 'src-tauri', 'target', target, 'release', 'bundle', 'dmg')
  logDirectory(resolve(frontendDir, 'src-tauri', 'target', target, 'release', 'bundle'), 'Bundle output root')
  logDirectory(sourceDir, 'DMG output')

  if (!existsSync(sourceDir)) {
    console.error(`DMG output directory not found: ${sourceDir}`)
    process.exit(1)
  }

  mkdirSync(releaseDir, { recursive: true })

  const artifacts = readdirSync(sourceDir).filter((file) => extname(file) === '.dmg')
  if (artifacts.length === 0) {
    console.error(`No DMG artifacts found in ${sourceDir}`)
    process.exit(1)
  }

  for (const artifact of artifacts) {
    const arch = targetLabels[target] || target
    const destinationName = `Crystal-OS-${appVersion}-${buildTime}-macos-${arch}.dmg`
    const destination = join(releaseDir, destinationName)
    copyFileSync(join(sourceDir, artifact), destination)
    console.log(`Copied ${destination}`)
  }
}

console.log(`Building Crystal OS macOS DMG with VITE_API_BASE=${apiBase}`)
console.log(`Root directory: ${rootDir}`)
console.log(`Frontend directory: ${frontendDir}`)
console.log(`Release directory: ${releaseDir}`)
console.log(`Node: ${process.version}`)
console.log(`Platform: ${process.platform} ${process.arch}`)

run('node', ['--version'])
run('pnpm', ['--version'])
run('rustc', ['--version'])
run('cargo', ['--version'])
run('pnpm', ['exec', 'tauri', '--version'])

for (const target of requestedTargets) {
  console.log(`\n==> Building macOS target ${target}`)
  run('rustup', ['target', 'add', target])
  run('pnpm', ['exec', 'tauri', 'build', '--bundles', 'dmg', '--target', target])
  copyArtifacts(target)
}
