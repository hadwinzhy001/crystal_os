# Dashboard Shell Layout PRD

## 模块定位

Dashboard Shell 是登录后页面的根布局，负责组织左侧 Sidebar、顶部 TopBar、主工作区 Workspace 和右侧任务栏。它不处理具体业务数据，只提供稳定的页面骨架。

## 桌面布局规格

## 组件布局关系

```txt
DashboardPage
  DashboardShell
    Sidebar
    MainArea
      TopBar
      Workspace
        ContentColumn
          DashboardSectionPlaceholder[]
        RightTaskPanel
```

父子尺寸责任：

| 父组件 | 子组件 | 布局方式 | 尺寸关系 |
|---|---|---|---|
| `DashboardPage` | `DashboardShell` | block | `DashboardShell` 占满 `100vw × 100vh` |
| `DashboardShell` | `Sidebar`, `MainArea` | grid | `grid-template-columns: 224px minmax(0, 1fr)` |
| `MainArea` | `TopBar`, `Workspace` | grid | `grid-template-rows: 88px minmax(0, 1fr)` |
| `Workspace` | `ContentColumn`, `RightTaskPanel` | grid | `grid-template-columns: minmax(0, 1fr) 320px` |
| `ContentColumn` | `DashboardSectionPlaceholder[]` | flex column | `gap: 20px`，子项宽度 `100%` |
| `RightTaskPanel` | `TaskGroup[]` | flex column | 面板宽度固定，内部纵向滚动或随 Workspace 滚动 |

推荐 CSS 结构：

```css
.shell {
  width: 100vw;
  height: 100vh;
  display: grid;
  grid-template-columns: var(--dashboard-sidebar-width) minmax(0, 1fr);
  overflow: hidden;
}

.mainArea {
  min-width: 0;
  height: 100vh;
  display: grid;
  grid-template-rows: var(--dashboard-topbar-height) minmax(0, 1fr);
}

.workspace {
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) var(--dashboard-right-panel-width);
  gap: 24px;
  overflow: auto;
}
```

### 全局 Shell

| 项目 | 规格 |
|---|---|
| 页面宽度 | `100vw` |
| 页面高度 | `100vh` |
| 背景色 | `#f7f9ff` 或浅灰蓝 |
| 布局 | CSS grid: `sidebar main` |
| 左侧栏宽度 | `224px` |
| 主区域宽度 | `calc(100vw - 224px)` |
| 页面滚动 | 禁止 body 横向滚动；主工作区内部纵向滚动 |

### MainArea

| 项目 | 规格 |
|---|---|
| 宽度 | `calc(100vw - 224px)` |
| 高度 | `100vh` |
| 布局 | `grid-template-rows: 88px 1fr` |
| 内边距 | 顶部栏内横向 `32px` |

### Workspace

| 项目 | 规格 |
|---|---|
| 容器高度 | `calc(100vh - 88px)` |
| 容器 padding | `0 24px 24px 32px` |
| 布局 | CSS grid |
| 列定义 | `minmax(0, 1fr) 320px` |
| 列间距 | `24px` |
| 滚动 | Workspace 内部可滚动 |

## 响应式规则

### 宽度 >= 1280px

- 使用完整三栏布局：Sidebar + ContentColumn + RightTaskPanel。
- Sidebar `224px`。
- RightTaskPanel `320px`。

### 1024px <= 宽度 < 1280px

- Sidebar 缩为 `88px` icon-only。
- RightTaskPanel 保持 `300px`。
- 顶部搜索框缩为 `260px`。

### 宽度 < 1024px

- RightTaskPanel 下移到主内容下方。
- Workspace 变为单列。
- Sidebar 可先保持 `72px` icon-only。

### 宽度 < 768px

- 当前阶段不重点支持。
- 可显示提示或基础纵向布局。

## 滚动策略

- `body` 不滚动。
- `Sidebar` 固定高度 `100vh`。
- `MainArea` 固定高度 `100vh`。
- `Workspace` 自己滚动，避免 TopBar 被滚走。

## 验收标准

- 页面无横向滚动条。
- TopBar 固定在 MainArea 顶部。
- Sidebar 不随 Workspace 滚动。
- 右侧任务栏在桌面端始终位于 Workspace 右侧。
