// TODO: 对应 tmp/prd/dashboard/00-overview.md 的“第一阶段先实现页面框架”，
// 后端数据契约确定后用真实工作区、导航和任务数据替换这些 fixtures。
export const primaryNavItems = [
  { id: 'workbench', labelKey: 'nav.workbench', icon: 'chat' },
  { id: 'home', labelKey: 'nav.home', icon: 'home', active: true },
]

export const systemNavItems = [
  { id: 'tasks', labelKey: 'nav.task', icon: 'tasks' },
  { id: 'context', labelKey: 'nav.context', icon: 'context' },
]

export const agentNavItems = [
  { id: 'team', labelKey: 'nav.team', icon: 'team' },
  { id: 'role', labelKey: 'nav.role', icon: 'role' },
  { id: 'skill', labelKey: 'nav.skill', icon: 'skill' },
]

export const spaceIconOptions = [
  { value: 'folder', labelKey: 'spaceIcons.folder' },
  { value: 'rocket', labelKey: 'spaceIcons.rocket' },
  { value: 'database', labelKey: 'spaceIcons.database' },
  { value: 'kanban', labelKey: 'spaceIcons.kanban' },
  { value: 'code', labelKey: 'spaceIcons.code' },
  { value: 'palette', labelKey: 'spaceIcons.palette' },
  { value: 'briefcase', labelKey: 'spaceIcons.briefcase' },
  { value: 'users', labelKey: 'spaceIcons.users' },
  { value: 'compass', labelKey: 'spaceIcons.compass' },
  { value: 'portal', labelKey: 'spaceIcons.portal' },
]

export const dashboardSections = [
  {
    id: 'input-layer',
    index: '01',
    titleKey: 'dashboardSections.inputLayer.title',
    descriptionKey: 'dashboardSections.inputLayer.description',
    height: 'large',
  },
  {
    id: 'ai-thinking',
    index: '02',
    titleKey: 'dashboardSections.aiThinking.title',
    descriptionKey: 'dashboardSections.aiThinking.description',
    height: 'medium',
  },
  {
    id: 'spaces',
    index: '03',
    titleKey: 'dashboardSections.spaces.title',
    descriptionKey: 'dashboardSections.spaces.description',
    height: 'space',
  },
]

export const skillSection = {
  id: 'skill',
  index: '04',
  titleKey: 'dashboardSections.skill.title',
  descriptionKey: 'dashboardSections.skill.description',
  height: 'medium',
}

export const taskGroups = [
  {
    id: 'review',
    labelKey: 'tasks.groups.review',
    count: 3,
    tone: 'pink',
    tasks: [
      { id: 'review-1', titleKey: 'tasks.items.review1.title', sourceKey: 'tasks.items.review1.source', time: '15m ago' },
      { id: 'review-2', titleKey: 'tasks.items.review2.title', sourceKey: 'tasks.items.review2.source', time: '1h ago' },
      { id: 'review-3', titleKey: 'tasks.items.review3.title', sourceKey: 'tasks.items.review3.source', time: '2h ago' },
    ],
  },
  {
    id: 'decision',
    labelKey: 'tasks.groups.decision',
    count: 2,
    tone: 'amber',
    tasks: [
      { id: 'decision-1', titleKey: 'tasks.items.decision1.title', sourceKey: 'tasks.items.decision1.source', time: '30m ago' },
      { id: 'decision-2', titleKey: 'tasks.items.decision2.title', sourceKey: 'tasks.items.decision2.source', time: '2h ago' },
    ],
  },
  {
    id: 'todo',
    labelKey: 'tasks.groups.todo',
    count: 6,
    tone: 'blue',
    tasks: [
      { id: 'todo-1', titleKey: 'tasks.items.todo1.title', sourceKey: 'tasks.items.todo1.source', time: '10m ago' },
      { id: 'todo-2', titleKey: 'tasks.items.todo2.title', sourceKey: 'tasks.items.todo2.source', time: '25m ago' },
      { id: 'todo-3', titleKey: 'tasks.items.todo3.title', sourceKey: 'tasks.items.todo3.source', time: '45m ago' },
    ],
  },
  {
    id: 'done',
    labelKey: 'tasks.groups.done',
    count: 4,
    tone: 'teal',
    tasks: [
      { id: 'done-1', titleKey: 'tasks.items.done1.title', sourceKey: 'tasks.items.done1.source', time: '1h ago' },
      { id: 'done-2', titleKey: 'tasks.items.done2.title', sourceKey: 'tasks.items.done2.source', time: '2h ago' },
      { id: 'done-3', titleKey: 'tasks.items.done3.title', sourceKey: 'tasks.items.done3.source', time: '3h ago' },
    ],
  },
]

export const coreTaskCards = [
  {
    id: 'distill-market-notes',
    titleKey: 'core.tasks.distill.title',
    actorKey: 'agents.insightTeam',
    type: 'Distill',
    status: 'running',
    progress: 68,
    sourceKey: 'core.sources.homeClaw',
    etaKey: 'core.eta.eightMinutes',
    summaryKey: 'core.tasks.distill.summary',
  },
  {
    id: 'ppt-board-review',
    titleKey: 'core.tasks.deck.title',
    actorKey: 'agents.deckWriter',
    type: 'PPT',
    status: 'review',
    progress: 84,
    source: 'Portal AI',
    etaKey: 'core.eta.needsReview',
    summaryKey: 'core.tasks.deck.summary',
  },
  {
    id: 'package-release',
    titleKey: 'core.tasks.release.title',
    actorKey: 'agents.release',
    type: 'Packaging',
    status: 'packaging',
    progress: 42,
    source: 'Crystal OS',
    etaKey: 'core.eta.twelveMinutes',
    summaryKey: 'core.tasks.release.summary',
  },
  {
    id: 'prd-synthesis',
    titleKey: 'core.tasks.prd.title',
    actorKey: 'agents.productTeam',
    type: 'Writing',
    status: 'running',
    progress: 55,
    sourceKey: 'core.sources.recorderBean',
    etaKey: 'core.eta.eighteenMinutes',
    summaryKey: 'core.tasks.prd.summary',
  },
  {
    id: 'source-index',
    titleKey: 'core.tasks.index.title',
    actorKey: 'agents.indexer',
    type: 'Indexing',
    status: 'queued',
    progress: 12,
    source: 'Workspace Sources',
    etaKey: 'core.eta.queued',
    summaryKey: 'core.tasks.index.summary',
  },
]

export const coreTeamCards = [
  {
    id: 'insight-team',
    nameKey: 'agents.insightTeam',
    role: 'Distill / Research',
    status: 'active',
    members: ['Source Reader', 'Evidence Ranker', 'Insight Writer'],
    currentTaskKey: 'core.tasks.distill.title',
  },
  {
    id: 'deck-team',
    nameKey: 'agents.deckWriter',
    role: 'PPT / Narrative',
    status: 'reviewing',
    members: ['Outline Planner', 'Slide Writer', 'Visual QA'],
    currentTaskKey: 'core.tasks.deck.title',
  },
  {
    id: 'release-team',
    nameKey: 'agents.release',
    role: 'Packaging / Delivery',
    status: 'packaging',
    members: ['Build Runner', 'Health Checker', 'Release Notes'],
    currentTaskKey: 'core.tasks.release.title',
  },
]

export const coreRoleCards = [
  {
    id: 'source-reader',
    name: 'Source Reader',
    scope: 'Input parsing / evidence extraction',
    ownerKey: 'agents.insightTeam',
    status: 'active',
    permissionKeys: ['roles.permissions.readSources', 'roles.permissions.extractQuotes', 'roles.permissions.tagContext'],
  },
  {
    id: 'evidence-ranker',
    name: 'Evidence Ranker',
    scope: 'Signal scoring / confidence ranking',
    ownerKey: 'agents.insightTeam',
    status: 'active',
    permissionKeys: ['roles.permissions.rankEvidence', 'roles.permissions.mergeDuplicates', 'roles.permissions.traceLineage'],
  },
  {
    id: 'prd-writer',
    name: 'PRD Writer',
    scope: 'Product requirement synthesis',
    ownerKey: 'agents.productTeam',
    status: 'drafting',
    permissionKeys: ['roles.permissions.readContext', 'roles.permissions.createOutput', 'roles.permissions.requestReview'],
  },
  {
    id: 'release-checker',
    name: 'Release Checker',
    scope: 'Build verification / delivery checks',
    ownerKey: 'agents.release',
    status: 'standby',
    permissionKeys: ['roles.permissions.runChecks', 'roles.permissions.collectLogs', 'roles.permissions.publishStatus'],
  },
]

export const lineageNodes = [
  { id: 'input-interview', labelKey: 'lineage.nodes.inputInterview', type: 'Input', x: 12, y: 22 },
  { id: 'input-competitor', labelKey: 'lineage.nodes.inputCompetitor', type: 'Input', x: 15, y: 68 },
  { id: 'context-pain', labelKey: 'lineage.nodes.contextPain', type: 'Context', x: 42, y: 34 },
  { id: 'context-persona', labelKey: 'lineage.nodes.contextPersona', type: 'Context', x: 42, y: 72 },
  { id: 'thinking-summary', labelKey: 'lineage.nodes.thinkingSummary', type: 'Thinking', x: 68, y: 26 },
  { id: 'thinking-prd', labelKey: 'lineage.nodes.thinkingPrd', type: 'Thinking', x: 70, y: 62 },
  { id: 'output-prd', labelKey: 'lineage.nodes.outputPrd', type: 'Output', x: 88, y: 44 },
]

export const lineageEdges = [
  { from: 'input-interview', to: 'context-pain', labelKey: 'lineage.edges.extractPainEvidence' },
  { from: 'input-interview', to: 'context-persona', labelKey: 'lineage.edges.summarizePersona' },
  { from: 'input-competitor', to: 'context-pain', labelKey: 'lineage.edges.addCompetitorContext' },
  { from: 'context-pain', to: 'thinking-summary', labelKey: 'lineage.edges.aggregateInsight' },
  { from: 'context-persona', to: 'thinking-prd', labelKey: 'lineage.edges.constrainRequirement' },
  { from: 'thinking-summary', to: 'output-prd', labelKey: 'lineage.edges.writeConclusion' },
  { from: 'thinking-prd', to: 'output-prd', labelKey: 'lineage.edges.generateScope' },
]
