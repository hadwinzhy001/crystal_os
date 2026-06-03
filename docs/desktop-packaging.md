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

## CI builds

The workflow `.github/workflows/desktop-build.yml` builds Windows and macOS artifacts from GitHub Actions. Run it manually and provide `api_base`, for example:

```text
https://api.your-domain.com
```

