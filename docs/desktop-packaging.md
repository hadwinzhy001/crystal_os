# Crystal OS Desktop Packaging

This project uses a thin Tauri desktop shell. The packaged app embeds `frontend/dist` and talks to the cloud backend through `VITE_API_BASE`.

## Configure the cloud backend

Create `frontend/.env.desktop` from the example:

```bash
cp frontend/.env.desktop.example frontend/.env.desktop
```

Set the API base:

```bash
VITE_API_BASE=https://api.your-domain.com
```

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

macOS release signing and notarization require an Apple Developer certificate and should be added before public distribution.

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

## GitHub Actions builds

The workflow `.github/workflows/desktop-build.yml` is also available for GitHub mirrors. Run it manually and provide `api_base`, for example:

```text
https://api.your-domain.com
```
