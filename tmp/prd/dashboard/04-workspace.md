# Workspace 与主内容占位 PRD

## 模块定位

Workspace 是顶部栏下方的主工作区。当前阶段忽略截图中间蓝色区域内的具体业务内容，只生成业务模块的外壳和占位结构。

## 内容结构

```txt
Workspace
  ContentColumn
    DashboardSectionPlaceholder: Input Layer
    DashboardSectionPlaceholder: AI Thinking
    DashboardSectionPlaceholder: Spaces
  RightTaskPanel
```

## Workspace 布局规格

| 项目 | 规格 |
|---|---|
| 容器高度 | `calc(100vh - 88px)` |
| 容器 padding | `0 24px 24px 32px` |
| 布局 | CSS grid |
| 列定义 | `minmax(0, 1fr) 320px` |
| 列间距 | `24px` |
| 滚动 | Workspace 不整体滚动；ContentColumn 固定撑满高度且不滚动；RightTaskPanel 固定并内部滚动 |

## 组件布局关系

```txt
Workspace
  ContentColumn       grid-column: 1
    SectionHeader     inside each placeholder
    SectionBody       inside each placeholder
  RightTaskPanel      grid-column: 2
```

推荐 CSS 结构：

```css
.workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 24px;
  min-height: 0;
  overflow: hidden;
}

.contentColumn {
  min-width: 0;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 20px;
  overflow: hidden;
}

.section {
  width: 100%;
  display: flex;
  flex-direction: column;
}
```

滚动边界：
- `Workspace` 不作为主滚动容器，避免右侧任务栏随中间内容一起滚动。
- `ContentColumn` 固定撑满 TopBar 下方高度，不单独滚动。
- 中间三个 Section 按比例分配高度，内容超出时先在卡片内部隐藏或压缩占位。
- `RightTaskPanel` 固定在 Workspace 右列，高度跟随 `calc(100vh - 88px)`。
- `RightTaskPanel` 内部的任务列表单独滚动。
- `< 1024px` 时 RightTaskPanel 下移，仍优先保持页面不横向滚动。

## ContentColumn 规格

| 模块 | 宽度 | 高度 | 说明 |
|---|---:|---:|---|
| ContentColumn | `100%` | auto | 主内容列 |
| Section 1 占位卡 | `100%` | `flex: 1.45` | Input Layer 容器占位 |
| Section 2 占位卡 | `100%` | `flex: 0.9` | AI Thinking 容器占位 |
| Section 3 占位卡 | `100%` | `flex: 1.05` | Spaces 容器占位 |
| Section gap | - | `20px` | 卡片之间 |

## DashboardSectionPlaceholder

每个 Section 只实现外框和 header，不填充截图中的真实业务明细。

### Header 结构

| 元素 | 尺寸 | 说明 |
|---|---:|---|
| 编号 badge | `32px × 32px` | `01` / `02` / `03` |
| 标题 | auto | `20px` 字号，半粗 |
| 描述 | auto | `14px` 字号 |
| 右侧按钮 | auto | `View All ...` |

### 占位内容

- 使用空白区域、skeleton line 或低透明矩形。
- 不实现真实表格、列表、卡片。
- 占位内容高度根据 Section 高度自适应。

## 视觉规格

| 项目 | 值 |
|---|---|
| 背景 | `rgba(255,255,255,0.72)` |
| 边框 | `1px solid rgba(120,144,190,0.14)` |
| 圆角 | `18px` |
| 阴影 | `0 16px 48px rgba(61, 86, 130, 0.08)` |
| 内边距 | `22px` |

## 第一阶段交互

- Section 右侧 `View All` 可 hover。
- Section 卡片本身不需要 hover。
- 不实现展开/折叠。

## 验收标准

- 中间区域只显示框架占位，不出现业务明细。
- 三个 Section 的纵向顺序与截图一致。
- 三个 Section 在桌面端撑满可用高度，不触发中间列滚动条。
- Section 宽度随 Workspace 自适应。
- 内容列和右侧任务栏之间间距稳定为 `24px`。
