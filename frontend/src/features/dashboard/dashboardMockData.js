// TODO: Replace these dashboard fixtures with workspace, navigation, and task data
// returned by the backend once the product data contracts are finalized.
export const primaryNavItems = [
  { id: 'home', label: 'Home', icon: 'home', active: true },
]

export const spaceNavItems = [
  { id: 'studio', label: '录音室', icon: 'box', color: 'blue' },
  { id: 'homeclaw', label: 'HomeClaw', icon: 'paw', color: 'indigo' },
  { id: 'zentv', label: 'Zen TV', icon: 'tv', color: 'violet' },
  { id: 'portal', label: 'Portal AI', icon: 'portal', color: 'green' },
  { id: 'mindos', label: 'MindOS', icon: 'circle', color: 'orange' },
]

export const utilityNavItems = [
  { id: 'inbox', label: 'Inbox', icon: 'mail', badge: 6 },
  { id: 'calendar', label: 'Calendar', icon: 'calendar' },
  { id: 'reports', label: 'Reports', icon: 'chart' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
]

export const dashboardSections = [
  {
    id: 'input-layer',
    index: '01',
    title: 'Input Layer',
    description: '用户上传、系统同步与 AI 主动采集的原始信息',
    actionLabel: 'View All Inputs',
    height: 'large',
  },
  {
    id: 'ai-thinking',
    index: '02',
    title: 'AI Thinking',
    description: 'AI 正在推理、细化并归纳这些信息',
    actionLabel: 'View All Thinking',
    height: 'medium',
  },
  {
    id: 'spaces',
    index: '03',
    title: 'Spaces',
    description: 'AI Agent 团队正在各 Space 中执行与产出',
    actionLabel: 'View All Spaces',
    height: 'space',
  },
]

export const taskGroups = [
  {
    id: 'review',
    label: '待 Review',
    count: 3,
    tone: 'pink',
    tasks: [
      { id: 'review-1', title: 'PRD V1.3 需要 Review', source: '来自 HomeClaw', time: '15m ago' },
      { id: 'review-2', title: '录音产品需求文档', source: '来自 录音室', time: '1h ago' },
      { id: 'review-3', title: 'AI 录音内容质量评估', source: '来自 Dashi', time: '2h ago' },
    ],
  },
  {
    id: 'decision',
    label: '待决策',
    count: 2,
    tone: 'amber',
    tasks: [
      { id: 'decision-1', title: '是否采用新的状态机方案?', source: '来自 HomeClaw', time: '30m ago' },
      { id: 'decision-2', title: 'Portal AI 能力边界确认', source: '来自 Portal AI', time: '2h ago' },
    ],
  },
  {
    id: 'todo',
    label: '待处理',
    count: 6,
    tone: 'blue',
    tasks: [
      { id: 'todo-1', title: '生成 3 个 PRD 草稿', source: '来自 Dashi', time: '10m ago' },
      { id: 'todo-2', title: '完善 HomeClaw 需求文档', source: '来自 HomeClaw', time: '25m ago' },
      { id: 'todo-3', title: '整理用户反馈并归类', source: '来自 录音室', time: '45m ago' },
    ],
  },
  {
    id: 'done',
    label: '已完成（待确认）',
    count: 4,
    tone: 'teal',
    tasks: [
      { id: 'done-1', title: '竞品分析报告已生成', source: '来自 Dashi', time: '1h ago' },
      { id: 'done-2', title: '用户访谈摘要已完成', source: '来自 Dashi', time: '2h ago' },
      { id: 'done-3', title: '环境感知模块设计完成', source: '来自 Zen TV', time: '3h ago' },
    ],
  },
]
