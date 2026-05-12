# Right Task Panel PRD

## 模块定位

RightTaskPanel 是 Dashboard 右侧固定待办栏，用于展示用户需要处理、决策、确认的任务分组。第一阶段使用静态 mock 数据。

## 内容结构

```txt
RightTaskPanel
  Header
    Title
    FilterButton
  TaskGroup[]
    GroupHeader
    TaskItem[]
    GroupFooter
```

## 内部布局关系

RightTaskPanel 是 Workspace 的右侧 grid 子项，内部使用纵向 flex 布局。
它不随中间 ContentColumn 滚动；任务列表区域单独滚动。

```txt
RightTaskPanel
  PanelHeader         fixed: 56px
  GroupList           flex: 1
    TaskGroup
      GroupHeader     fixed: 32px
      TaskItem[]      fixed: 56px each
      GroupFooter     fixed: 32px
      Separator       fixed: 1px
```

推荐 CSS 结构：

```css
.panel {
  width: 320px;
  min-width: 0;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.groupList {
  min-height: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 18px;
  overflow-y: auto;
}

.taskItem {
  min-width: 0;
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr) auto;
  gap: 10px;
  align-items: center;
}
```

## UI 尺寸规格

| 模块 | 宽度 | 高度 | 说明 |
|---|---:|---:|---|
| RightTaskPanel 容器 | `320px` | `100%` | 固定右栏 |
| Header | `100%` | `56px` | 标题 + filter |
| 标题 | auto | `24px` | `待我处理 (15)` |
| Filter 按钮 | `56px` | `32px` | `全部` |
| TaskGroup | `100%` | auto | 分组列表 |
| TaskGroup Header | `100%` | `32px` | 彩色 dot + 标题 + count |
| Task item | `100%` | `56px` | icon + title + meta + time |
| Group footer | `100%` | `32px` | `查看全部` |
| Group separator | `100%` | `1px` | 分割线 |

## 视觉规格

- 背景透明或非常浅的 `rgba(255,255,255,0.36)`。
- 与主内容之间可使用左边线 `1px solid rgba(120,144,190,0.12)`。
- 内边距 `20px 18px 24px`。
- 列表内部 gap `10px`。
- 任务项 hover 背景 `rgba(89,103,243,0.06)`。

## 默认分组

### 待 Review

- count: `3`
- dot color: `#d7578f`

### 待决策

- count: `2`
- dot color: `#b58b51`

### 待处理

- count: `6`
- dot color: `#3178f6`

### 已完成（待确认）

- count: `4`
- dot color: `#24aaa5`

## TaskItem 内容

| 字段 | 示例 | 说明 |
|---|---|---|
| icon | document/check icon | 左侧 `28px × 28px` |
| title | `PRD V1.3 需要 Review` | 单行截断 |
| source | `来自 HomeClaw` | 次级文字 |
| time | `15m ago` | 右侧小字 |

## 第一阶段交互

- FilterButton 可 hover，不弹出菜单。
- TaskItem 可 hover，不打开详情。
- GroupFooter 可 hover，不跳转。

## 响应式

### >= 1280px

- 固定右侧宽度 `320px`。

### 1024px - 1280px

- 宽度可降为 `300px`。

### < 1024px

- RightTaskPanel 下移到主内容下方。
- 宽度 `100%`。

## 验收标准

- 右侧任务栏固定在 Workspace 右列。
- 中间内容滚动时，右侧任务栏位置不变。
- 任务过多时，右侧任务列表内部滚动。
- 分组标题、任务项、查看全部层级清晰。
- 任务项文字超长时不撑破面板。
- 与主内容列之间有稳定分隔。
