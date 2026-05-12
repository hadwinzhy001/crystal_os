# Dashboard 实现计划 PRD

## 组件清单

### DashboardPage

职责：
- 登录后主页面入口。
- 组合 `DashboardShell`。
- 暂时使用 mock 数据。

### DashboardShell

职责：
- 管理整体两栏布局。
- 包含 `Sidebar` 和 `MainArea`。

### Sidebar

职责：
- 展示品牌、主导航、Space 导航、快捷入口和用户信息。
- 当前只需要静态选中态。

### TopBar

职责：
- 展示问候语、搜索框、通知按钮、添加入口按钮。
- 搜索框和按钮先无真实交互。

### Workspace

职责：
- 管理主内容列和右侧任务栏布局。
- 控制滚动。

### DashboardSectionPlaceholder

职责：
- 生成中间业务模块的低保真容器。
- 仅展示 section header 和空白/skeleton 区域。

### RightTaskPanel

职责：
- 展示待办任务分组框架。
- 数据可先写死。

## 建议文件结构

```txt
frontend/src/pages/dashboard/
  DashboardPage.jsx
  DashboardPage.module.css

frontend/src/features/dashboard/
  DashboardShell.jsx
  DashboardShell.module.css
  Sidebar.jsx
  Sidebar.module.css
  TopBar.jsx
  TopBar.module.css
  Workspace.jsx
  Workspace.module.css
  DashboardSectionPlaceholder.jsx
  DashboardSectionPlaceholder.module.css
  RightTaskPanel.jsx
  RightTaskPanel.module.css
  dashboardMockData.js
```

## 第一阶段实现范围

- `DashboardPage`
- `DashboardShell`
- `Sidebar`
- `TopBar`
- `Workspace`
- `RightTaskPanel`
- `DashboardSectionPlaceholder`
- mock data

## 第一阶段交互需求

- Sidebar item hover / active。
- Search input focus。
- Notification button hover。
- Add Input button hover。
- RightTask item hover。
- 主内容占位卡 hover 不需要。

不实现：
- 页面跳转。
- 真实搜索。
- 通知弹窗。
- Add Input 弹窗。
- 任务详情抽屉。

## 工程约束

- 使用 React + Mantine。
- 样式使用 CSS Modules。
- Dashboard tokens 可以先放在 `DashboardShell.module.css` 或补充到全局 `tokens.css`。
- 图标优先复用现有 `components/icons.jsx`，缺少的再补。
- 登录后的 `App.jsx` 分支渲染 `DashboardPage`，不再显示 `Hello World`。

## 验收标准

- 登录成功后进入 Dashboard 框架页。
- 页面在 `1600 × 1080` 下与参考截图的外壳布局相近。
- 左侧 Sidebar、顶部 TopBar、右侧 TaskPanel 清晰可见。
- 中间蓝色区域内只显示占位框架，不填具体业务内容。
- 页面不依赖外部字体 CDN。
- 不出现横向滚动条。
- 前端仍通过 `docker compose up --build -d` 构建并由 Nginx serve。
