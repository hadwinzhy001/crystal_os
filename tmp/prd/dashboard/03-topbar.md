# TopBar PRD

## 模块定位

TopBar 位于主区域顶部，展示用户问候、系统状态、搜索入口、通知入口和新增输入按钮。

## 内容结构

```txt
TopBar
  Greeting
  Actions
    SearchBox
    NotificationButton
    AddInputButton
```

## UI 尺寸规格

| 模块 | 宽度 | 高度 | 说明 |
|---|---:|---:|---|
| TopBar 容器 | `100%` | `88px` | 与 Sidebar 右侧对齐 |
| 问候区域 | `360px` | `56px` | 左侧 |
| 主标题 | auto | `28px` | `Good morning, admin 👋` |
| 副标题 | auto | `20px` | `系统正在高效运行中` |
| 搜索框 | `320px` | `44px` | 右侧工具区 |
| 通知按钮 | `44px` | `44px` | badge 可覆盖右上 |
| Add Input 按钮 | `148px` | `44px` | 主按钮 |

## 布局

- TopBar 使用 flex。
- 左侧问候区靠左。
- 右侧工具区靠右。
- 右侧工具区 gap `18px`。
- 搜索框、通知按钮、Add Input 按钮垂直居中。

## 内部布局关系

```txt
TopBar
  GreetingGroup       width: minmax(260px, 1fr)
  ActionGroup         width: auto
    SearchBox         fixed: 320px
    Notification      fixed: 44px
    AddInputButton    fixed: 148px
```

推荐 CSS 结构：

```css
.topbar {
  height: 88px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 0 32px;
}

.greeting {
  min-width: 0;
}

.actions {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 18px;
}
```

压缩规则：
- 优先压缩 `SearchBox` 宽度。
- `AddInputButton` 不低于 `132px`。
- `NotificationButton` 固定 `44px`。
- `GreetingGroup` 文案超长时单行截断，不挤压右侧工具区。

## 内容

### Greeting

- title: `Good morning, admin 👋`
- subtitle: `系统正在高效运行中`

### SearchBox

- placeholder: `Search anything...`
- 左侧搜索 icon。
- 右侧快捷键提示 `⌘ K` 或 `Ctrl K`。

### NotificationButton

- 铃铛 icon。
- badge 默认 `2`。

### AddInputButton

- 左侧加号 icon。
- 文案 `Add Input`。
- 右侧下拉 chevron。

## 状态

| 状态 | 视觉 |
|---|---|
| Search focus | border 主色，轻微阴影 |
| Notification hover | 背景浅蓝 |
| AddInput hover | 主色略加深 |
| Badge | 红色圆形，`16px × 16px` |

## 第一阶段交互

- SearchBox 可输入，但不触发搜索。
- NotificationButton 点击无弹窗。
- AddInputButton 点击无弹窗。
- 快捷键提示仅展示，不实现监听。

## 验收标准

- TopBar 高度稳定为 `88px`。
- 问候文案与右侧工具区不重叠。
- 在 `1280px` 宽度下搜索框可缩短但不挤压 Add Input。
