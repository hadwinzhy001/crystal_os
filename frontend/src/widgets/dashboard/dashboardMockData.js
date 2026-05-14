// TODO: 对应 tmp/prd/dashboard/00-overview.md 的“第一阶段先实现页面框架”，
// 后端数据契约确定后用真实工作区、导航和任务数据替换这些 fixtures。
export const primaryNavItems = [
  { id: 'home', label: 'Home', icon: 'home', active: true },
]

export const systemNavItems = [
  { id: 'tasks', label: 'Task', icon: 'tasks' },
  { id: 'context', label: 'Context', icon: 'context' },
]

export const agentNavItems = [
  { id: 'team', label: 'Team', icon: 'team' },
  { id: 'role', label: 'Role', icon: 'role' },
]

export const spaceIconOptions = [
  { value: 'folder', label: 'Folder' },
  { value: 'rocket', label: 'Launch' },
  { value: 'database', label: 'Data' },
  { value: 'kanban', label: 'Board' },
  { value: 'code', label: 'Code' },
  { value: 'palette', label: 'Design' },
  { value: 'briefcase', label: 'Work' },
  { value: 'users', label: 'Team' },
  { value: 'compass', label: 'Explore' },
  { value: 'portal', label: 'AI' },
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

export const coreTaskCards = [
  {
    id: 'distill-market-notes',
    title: 'Distill 用户访谈与竞品材料',
    actor: 'Insight Agent Team',
    type: 'Distill',
    status: 'running',
    progress: 68,
    source: 'HomeClaw / Sources',
    eta: '8 min',
    summary: '正在抽取高频痛点、购买触发点和需求证据，准备输出成结构化 insight。',
  },
  {
    id: 'ppt-board-review',
    title: '生成董事会汇报 PPT',
    actor: 'Deck Writer Agent',
    type: 'PPT',
    status: 'review',
    progress: 84,
    source: 'Portal AI',
    eta: 'Needs review',
    summary: '初稿已经完成，正在补齐结论页和风险页，等待人工确认表达口径。',
  },
  {
    id: 'package-release',
    title: '打包 Crystal OS 前端预览版本',
    actor: 'Release Agent',
    type: 'Packaging',
    status: 'packaging',
    progress: 42,
    source: 'Crystal OS',
    eta: '12 min',
    summary: '正在整理构建产物、生成 release note，并检查容器健康状态。',
  },
  {
    id: 'prd-synthesis',
    title: '合成录音豆 PRD V1.4',
    actor: 'Product Agent Team',
    type: 'Writing',
    status: 'running',
    progress: 55,
    source: '录音豆',
    eta: '18 min',
    summary: '正在合并需求变更、用户反馈和工程约束，生成下一版 PRD 草稿。',
  },
  {
    id: 'source-index',
    title: '重建 Source 索引',
    actor: 'Indexer Agent',
    type: 'Indexing',
    status: 'queued',
    progress: 12,
    source: 'Workspace Sources',
    eta: 'Queued',
    summary: '等待当前 distill 任务释放资源后，重新扫描 source 目录和引用关系。',
  },
]

export const coreTeamCards = [
  {
    id: 'insight-team',
    name: 'Insight Agent Team',
    role: 'Distill / Research',
    status: 'active',
    members: ['Source Reader', 'Evidence Ranker', 'Insight Writer'],
    currentTask: 'Distill 用户访谈与竞品材料',
  },
  {
    id: 'deck-team',
    name: 'Deck Writer Agent',
    role: 'PPT / Narrative',
    status: 'reviewing',
    members: ['Outline Planner', 'Slide Writer', 'Visual QA'],
    currentTask: '生成董事会汇报 PPT',
  },
  {
    id: 'release-team',
    name: 'Release Agent',
    role: 'Packaging / Delivery',
    status: 'packaging',
    members: ['Build Runner', 'Health Checker', 'Release Notes'],
    currentTask: '打包 Crystal OS 前端预览版本',
  },
]

export const coreRoleCards = [
  {
    id: 'source-reader',
    name: 'Source Reader',
    scope: 'Input parsing / evidence extraction',
    owner: 'Insight Agent Team',
    status: 'active',
    permissions: ['Read sources', 'Extract quotes', 'Tag context'],
  },
  {
    id: 'evidence-ranker',
    name: 'Evidence Ranker',
    scope: 'Signal scoring / confidence ranking',
    owner: 'Insight Agent Team',
    status: 'active',
    permissions: ['Rank evidence', 'Merge duplicates', 'Trace lineage'],
  },
  {
    id: 'prd-writer',
    name: 'PRD Writer',
    scope: 'Product requirement synthesis',
    owner: 'Product Agent Team',
    status: 'drafting',
    permissions: ['Read context', 'Create output', 'Request review'],
  },
  {
    id: 'release-checker',
    name: 'Release Checker',
    scope: 'Build verification / delivery checks',
    owner: 'Release Agent',
    status: 'standby',
    permissions: ['Run checks', 'Collect logs', 'Publish status'],
  },
]

export const lineageNodes = [
  { id: 'input-interview', label: '用户访谈录音', type: 'Input', x: 12, y: 22 },
  { id: 'input-competitor', label: '竞品截图', type: 'Input', x: 15, y: 68 },
  { id: 'context-pain', label: '高频痛点上下文', type: 'Context', x: 42, y: 34 },
  { id: 'context-persona', label: '目标用户画像', type: 'Context', x: 42, y: 72 },
  { id: 'thinking-summary', label: 'Insight Summary', type: 'Thinking', x: 68, y: 26 },
  { id: 'thinking-prd', label: 'PRD 推理链', type: 'Thinking', x: 70, y: 62 },
  { id: 'output-prd', label: 'PRD V1.4', type: 'Output', x: 88, y: 44 },
]

export const lineageEdges = [
  { from: 'input-interview', to: 'context-pain', label: '抽取痛点证据' },
  { from: 'input-interview', to: 'context-persona', label: '归纳用户特征' },
  { from: 'input-competitor', to: 'context-pain', label: '补充竞品对照' },
  { from: 'context-pain', to: 'thinking-summary', label: '聚合成 insight' },
  { from: 'context-persona', to: 'thinking-prd', label: '约束需求表达' },
  { from: 'thinking-summary', to: 'output-prd', label: '写入结论章节' },
  { from: 'thinking-prd', to: 'output-prd', label: '生成方案与范围' },
]
