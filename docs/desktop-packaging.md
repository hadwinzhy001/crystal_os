# Crystal OS Desktop Packaging

This project uses a thin Tauri desktop shell. The packaged app embeds `frontend/dist` and talks to the cloud backend through `VITE_API_BASE`.

The current desktop packaging target is internal distribution. The app is not configured for public code signing, notarization, app store release, or auto-update.

## Configure the cloud backend

Create `frontend/.env.desktop` from the example:

```bash
cp frontend/.env.desktop.example frontend/.env.desktop
```

Set the API base:

```bash
VITE_API_BASE=https://api.your-domain.com
```

`VITE_API_BASE` must be an absolute `http://` or `https://` URL. Desktop builds fail fast when this value is missing, because a packaged app cannot rely on the Vite development proxy.

## Development

```bash
cd frontend
pnpm install
pnpm desktop:dev
```

## Build

Tauri requires Rust and the platform-specific native build toolchain.

Windows:

```bash
cd frontend
pnpm desktop:build:windows
```

The MSI is emitted under `frontend/src-tauri/target/release/bundle/msi/`.

macOS:

```bash
cd frontend
pnpm desktop:build:mac
```

The `.app` and `.dmg` bundles are emitted under `frontend/src-tauri/target/release/bundle/`.

## Internal installation notes

These packages are intended for trusted internal users.

Windows:

- The MSI may show an unknown publisher or SmartScreen warning because it is not code-signed.
- Users should install only artifacts produced by the project CI jobs.

macOS:

- The DMG may show a Gatekeeper warning because it is not notarized.
- Users can right-click the app and choose Open for the first launch, or remove the quarantine flag for an internal artifact:

```bash
xattr -dr com.apple.quarantine "/Applications/Crystal OS.app"
```

Public distribution should add Apple Developer signing and notarization before release.

## macOS architecture

The GitHub workflow uses `macos-latest`, which currently builds for the runner architecture. For internal distribution, keep one of these policies explicit:

- Apple Silicon only: build on an arm64 macOS runner and distribute that DMG.
- Intel and Apple Silicon: add separate arm64 and x64 macOS jobs and label each artifact by architecture.

Do not assume a single DMG supports every Mac unless the workflow has been changed to build a universal app.

## Versioning and artifacts

The app version lives in `frontend/src-tauri/tauri.conf.json`. Bump it for internal releases that users may need to distinguish.

GitHub artifact names include the workflow run number. GitLab artifact names include the short commit SHA. Keep the installer filename and the CI artifact together when sharing a build.

## Reproducibility

`frontend/src-tauri/Cargo.lock` should be committed once generated in an environment with Rust installed. This keeps Tauri and Rust dependency resolution stable across local machines and CI runners.

The Tauri project uses `frontend/src-tauri/.cargo/config.toml` to route crates.io through the RSProxy sparse registry, which is usually faster from mainland China. If a runner outside China has trouble reaching that mirror, remove that config file or switch it back to the default crates.io sparse registry.

```bash
cd frontend/src-tauri
cargo generate-lockfile
```

## GitLab CI builds

The workflow `.gitlab-ci.yml` defines manual desktop build jobs:

- `desktop:windows` emits an MSI artifact.
- `desktop:macos` emits a DMG artifact.

Before running either job, set the GitLab CI variable:

```text
DESKTOP_API_BASE=https://api.your-domain.com
```

The jobs require platform runners:

- `desktop:windows`: a Windows runner with Node, Corepack, Rust and WebView2 build prerequisites.
- `desktop:macos`: a macOS runner with Node, Corepack, Rust and Xcode command-line tools.

The build fails before packaging if `DESKTOP_API_BASE` is missing or is not an absolute `http(s)` URL.

## GitHub Actions builds

The workflow `.github/workflows/desktop-build.yml` is also available for GitHub mirrors. Run it manually and provide `api_base`, for example:

```text
https://api.your-domain.com
```

The uploaded artifacts are named with the workflow run number, for example `crystal-os-windows-msi-123`.
