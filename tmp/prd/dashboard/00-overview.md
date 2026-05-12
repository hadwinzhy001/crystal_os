# Crystal OS Dashboard PRD 总览

## 背景

登录成功后进入 Crystal OS Dashboard。当前阶段先实现页面框架，不实现截图中间蓝色标注区域内的详细业务内容。目标是把 Dashboard 外壳、导航、顶部工具栏、右侧待办栏和主内容占位结构搭起来，为后续业务模块接入提供稳定布局。

参考截图尺寸约为 `1600 × 1080`。本文档集中的 UI 尺寸以桌面端 `1440px - 1600px` 宽度为基准。

## 文档结构

| 文档 | 内容 |
|---|---|
| [01-shell-layout.md](./01-shell-layout.md) | Dashboard 整体 Shell、栅格、滚动、响应式规则 |
| [02-sidebar.md](./02-sidebar.md) | 左侧 Sidebar 信息架构、尺寸、状态 |
| [03-topbar.md](./03-topbar.md) | 顶部问候、搜索、通知、Add Input |
| [04-workspace.md](./04-workspace.md) | 主工作区和中间占位模块 |
| [05-right-task-panel.md](./05-right-task-panel.md) | 右侧待办面板、任务分组、任务项 |
| [06-implementation-plan.md](./06-implementation-plan.md) | 组件拆分、文件结构、验收标准 |

## 产品目标

- 登录成功后展示 Dashboard 框架页。
- 保留截图中的整体信息架构：左侧导航、顶部栏、中间主工作区、右侧任务栏。
- 中间主工作区先使用低保真占位模块，不填充具体业务明细。
- 框架需具备稳定尺寸、滚动区域和响应式约束，后续模块接入时不大改布局。
- 视觉风格延续当前 Crystal OS：浅色、柔和阴影、圆角、蓝紫主色、工作台式密度。

## 非目标

- 不实现真实 Dashboard 数据接口。
- 不实现中间业务模块的完整卡片内容。
- 不实现搜索、通知、Add Input 的真实交互。
- 不实现移动端完整体验，仅保证窄屏不崩。

## 页面结构

```txt
DashboardShell
  Sidebar
  MainArea
    TopBar
    Workspace
      ContentColumn
        DashboardSectionPlaceholder[]
      RightTaskPanel
```

## UI Token 建议

| Token | 值 |
|---|---|
| `--dashboard-sidebar-width` | `224px` |
| `--dashboard-topbar-height` | `88px` |
| `--dashboard-right-panel-width` | `320px` |
| `--dashboard-page-bg` | `#f7f9ff` |
| `--dashboard-card-bg` | `rgba(255, 255, 255, 0.72)` |
| `--dashboard-panel-bg` | `rgba(255, 255, 255, 0.36)` |
| `--dashboard-border` | `rgba(120, 144, 190, 0.14)` |
| `--dashboard-text` | `#111a3a` |
| `--dashboard-muted` | `#697499` |
| `--dashboard-primary` | `#5967f3` |
| `--dashboard-blue` | `#3178f6` |
| `--dashboard-radius-lg` | `18px` |
| `--dashboard-radius-md` | `12px` |
| `--dashboard-shadow-card` | `0 16px 48px rgba(61, 86, 130, 0.08)` |

## 总体验收标准

- 登录成功后进入 Dashboard 框架页。
- 页面在 `1600 × 1080` 下与参考截图的外壳布局相近。
- 左侧 Sidebar、顶部 TopBar、右侧 TaskPanel 清晰可见。
- 中间蓝色区域内只显示占位框架，不填具体业务内容。
- 页面不依赖外部字体 CDN。
- 不出现横向滚动条。
- 前端仍通过 `docker compose up --build -d` 构建并由 Nginx serve。
