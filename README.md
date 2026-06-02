# Crystal OS

Crystal OS 是一个本地优先的 AI 工作空间。当前仓库包含前端、后端、数据库迁移、Codex Workbench 集成、文件/来源管理、OCR 与开发调试接口。

## 功能概览

- Space 管理：创建、重命名、删除业务空间，并为每个 Space 维护独立 workspace。
- Workbench：基于 OpenAI Codex CLI/Python SDK 的会话式编码/任务执行界面。
- Sources：上传和管理文件、URL、文本来源，并关联到 Space。
- OCR：通过后端平台服务调用 OCR 能力。
- Auth：内置 JWT 登录和开发默认管理员。
- Dev DB：开发环境可打开数据库表结构、预览和只读 SQL 查询接口。

## 技术栈

- Frontend：React 19、Vite、Mantine 9、mantine-datatable、Tailwind CSS
- Backend：Python 3.12、FastAPI、Pydantic v2、psycopg 3
- Runtime：Docker Compose、PostgreSQL 16
- AI Runtime：`openai-codex-cli-bin` / Codex Python SDK `0.136.0`

## 目录结构

```text
Crystal_OS/
  backend/                 FastAPI 应用、平台服务、数据库迁移
  frontend/                React + Vite 前端
  db/init/                 PostgreSQL 初始化入口
  crystal-os-workspace/    Codex/Workbench 挂载 workspace
  docker-compose.yml       默认本地 dev 运行环境
```

`backend-base` 镜像的 build context 是仓库上一级目录，并会复制 sibling `codex/sdk/python`。推荐本地目录保持如下结构：

```text
crystal_os/
  Crystal_OS/
  codex/
  model/
```

## 环境变量

根目录 `.env` 由 Docker Compose 读取。不要提交真实密钥。

最小开发配置示例：

```env
POSTGRES_DB=crystal_os
POSTGRES_USER=crystal
POSTGRES_PASSWORD=crystal_dev_password
POSTGRES_PORT=5432

JWT_SECRET=change-me
DEFAULT_ADMIN_USERNAME=admin
DEFAULT_ADMIN_PASSWORD=1234abcd

ENABLE_DEV_DB=true
CODEX_SDK_MODEL=gpt-5.5
CODEX_CLI_VERSION=0.136.0

OSS_BUCKET=
OSS_ENDPOINT=
ALIBABA_CLOUD_ACCESS_KEY_ID=
ALIBABA_CLOUD_ACCESS_KEY_SECRET=
OSS_POLICY_EXPIRE_SECONDS=600
OSS_MAX_FILE_SIZE_BYTES=104857600
```

Codex 认证默认通过 Compose 挂载本机 auth 文件：

```text
<your-home>/.codex/auth.json -> /root/.codex/auth.json
```

如果你的机器路径不同，需要调整 `docker-compose.yml` 里的 backend volume。也可以通过 `OPENAI_API_KEY` 注入，由后端启动时调用 SDK 登录。

## 本地启动（默认 Dev Docker）

首次启动先构建 Codex backend base 镜像：

```bash
docker compose --profile build-base build backend-base
```

启动默认开发环境：

```bash
docker compose up -d --build
```

默认 Compose 使用 dev Docker：

- Frontend 使用 `frontend/Dockerfile` 的 `dev` target 启动 `pnpm dev`，并挂载 `./frontend:/app`。修改前端代码后由 Vite HMR 直接生效。
- Backend 使用 `backend/build/Dockerfile` 的 `dev` target 启动 `uvicorn --reload`，并挂载 `./backend:/app`。修改 Python 代码后服务自动 reload。
- Frontend dev server 会把 `/api` 代理到 Compose 内的 `http://backend:8000`。
- `frontend_node_modules` 使用 Docker volume 保存容器内依赖，避免宿主机 bind mount 覆盖镜像里的 `node_modules`。
- Dev 和 prod 共用同一个 Dockerfile，Compose 只切换 build target，避免依赖和基础镜像配置漂移。

访问地址：

- Frontend: http://localhost:5173
- Backend API: http://localhost:8000
- Backend Docs: http://localhost:8000/docs
- PostgreSQL: localhost:5432

默认登录账号来自环境变量，开发默认值为：

```text
admin / 1234abcd
```

## 常用命令

查看服务状态：

```bash
docker compose ps
```

查看日志：

```bash
docker compose logs -f backend
docker compose logs -f frontend
```

进入后端容器：

```bash
docker compose exec backend bash
```

确认 Codex runtime 版本：

```bash
docker compose exec backend codex --version
```

如果修改了前端依赖、后端依赖、Codex 版本或基础系统依赖，需要重建对应镜像：

```bash
docker compose build backend frontend
docker compose up -d
```

重建 Codex base 镜像：

```bash
docker compose --profile build-base build backend-base
docker compose build backend
```

## 生产镜像构建

默认 Compose 不再构建 nginx 静态前端镜像。需要验证生产构建时使用 `prod` profile；它会使用同一组 Dockerfile 的 `prod` target：

```bash
docker compose --profile prod build backend-prod frontend-prod
```

本地运行生产镜像可指定 prod 服务，端口默认避开 dev 服务：

```bash
docker compose --profile prod up -d postgres backend-prod frontend-prod
```

- Production Frontend: http://localhost:8080
- Production Backend API: http://localhost:8001

也可以继续直接在宿主机跑前端：

```bash
cd frontend
pnpm install
pnpm dev
```

前端构建验证：

```bash
cd frontend
pnpm build
```

## 数据库

后端启动时会自动执行 `backend/database/migrations/sql` 下的迁移，并确保默认管理员存在。PostgreSQL 数据保存在 Compose volume `postgres_data` 中。

如果需要重置本地数据库，先确认不需要保留数据，再删除 volume：

```bash
docker compose down
docker volume rm crystal_os_postgres_data
docker compose up -d
```

实际 volume 名可能受 Compose project name 影响，可用 `docker volume ls` 确认。

## Codex Workbench

Workbench 会为 Space 创建或复用 workspace：

```text
crystal-os-workspace/spaces/<space-slug>/
```

Codex SDK 0.136.0 支持在 thread/turn 级别设置 `approval_mode`、`sandbox`、`model`、`service_tier` 等参数。当前后端默认通过 workspace cwd 运行，并按 Space/session 保存 thread 映射。

相关代码：

- `backend/platform_services/harness/codex/session.py`
- `backend/platform_services/harness/codex/schemas.py`
- `frontend/src/widgets/dashboard/WorkbenchView.jsx`

## OCR 与模型缓存

Compose 将上一级 `../model` 挂载到后端容器 `/app/model`，用于 OCR 模型缓存：

```text
../model -> /app/model
```

首次 OCR 调用可能触发模型下载，耗时取决于网络和缓存状态。

## 开发注意事项

- 不要提交 `.env` 中的真实密钥。
- 修改 Codex CLI/SDK 版本后，需要重建 `backend-base` 和 `backend`。
- 修改数据库 schema 时，新增 SQL migration，不要直接改已有线上迁移语义。
- Workbench workspace 内容在 `crystal-os-workspace/`，通常不应作为应用代码提交。
