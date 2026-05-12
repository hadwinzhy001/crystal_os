# Sidebar PRD

## 模块定位

Sidebar 是 Dashboard 的主导航入口，承担品牌展示、当前页面导航、Spaces 快捷入口、系统工具入口和用户信息展示。

## 内容结构

```txt
Sidebar
  Brand
  PrimaryNav
  SpacesNav
  UtilityNav
  UserProfile
  ThemeButton
```

## 内部布局关系

Sidebar 使用纵向 flex 布局，品牌区在顶部，用户区和主题按钮固定在底部，中间导航区占据剩余空间。

```txt
Sidebar
  Brand               fixed: 88px
  NavScrollArea       flex: 1; overflow-y: auto
    PrimaryNav
    SpacesNav
    UtilityNav
  UserProfile         fixed: 72px
  ThemeButtonRow      fixed: 40px
```

推荐 CSS 结构：

```css
.sidebar {
  width: 224px;
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.navScrollArea {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.userProfile {
  flex: 0 0 72px;
}
```

## UI 尺寸规格

| 模块 | 宽度 | 高度 | 说明 |
|---|---:|---:|---|
| Sidebar 容器 | `224px` | `100vh` | 固定左侧 |
| Logo 区 | `224px` | `88px` | 顶部品牌展示 |
| Logo 图标 | `32px` | `32px` | 左侧图标 |
| Logo 文案 | auto | `24px` | `Crystal OS` |
| 主导航区 | `192px` | auto | 左右 margin `16px` |
| 导航项 | `176px` | `48px` | 圆角 `12px`，icon + text |
| Spaces 标题 | `176px` | `32px` | 小号大写/半粗 |
| 分割线 | `176px` | `1px` | 低透明边线 |
| 用户区 | `192px` | `72px` | 底部固定 |
| 用户头像 | `40px` | `40px` | 圆形 |
| 设置/主题按钮 | `32px` | `32px` | 底部辅助入口 |

## 导航内容

### 主导航

- Home

### Spaces

- 录音室
- HomeClaw
- Zen TV
- Portal AI
- MindOS

### Utility

- Inbox，badge 默认 `6`
- Calendar
- Reports
- Settings

### UserProfile

- avatar
- username: `admin`
- role: `Administrator`
- chevron icon

## 状态

| 状态 | 视觉 |
|---|---|
| 默认 | 透明背景，文字 `#49527a` |
| Hover | 背景 `rgba(89, 103, 243, 0.08)` |
| Active | 背景 `rgba(89, 103, 243, 0.12)`，文字主色 |
| Badge | 红色圆形，`22px × 22px` |

## 行为

- 当前激活项为 `Home`。
- Sidebar 固定，不随主内容滚动。
- 第一阶段不实现路由跳转。
- 点击导航项可先保持无操作或 console debug。

## 响应式

### 1024px - 1280px

- Sidebar 缩为 `88px`。
- 隐藏文字，只保留图标。
- Logo 只保留图标。
- UserProfile 只保留头像。

### < 1024px

- Sidebar 可缩为 `72px`。
- Utility 和 Spaces 可折叠，仅保留常用入口。

## 验收标准

- 桌面端左侧栏宽度稳定为 `224px`。
- Home 有清晰 active 状态。
- Inbox badge 位置不挤压文字。
- 底部用户区贴近底部且不遮挡导航项。
