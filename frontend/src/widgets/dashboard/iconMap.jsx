import {
  IconBox,
  IconBriefcase,
  IconCalendar,
  IconChartBar,
  IconCircleDot,
  IconCode,
  IconCompass,
  IconCpu2,
  IconDatabase,
  IconDeviceTv,
  IconFileText,
  IconFolder,
  IconGitBranch,
  IconHome,
  IconLayoutKanban,
  IconPalette,
  IconPaw,
  IconRocket,
  IconSettings,
  IconSparkles,
  IconUserCog,
  IconUsers,
} from '@tabler/icons-react'

const iconMap = {
  box: IconBox,
  briefcase: IconBriefcase,
  calendar: IconCalendar,
  chart: IconChartBar,
  circle: IconCircleDot,
  code: IconCode,
  compass: IconCompass,
  database: IconDatabase,
  folder: IconFolder,
  home: IconHome,
  kanban: IconLayoutKanban,
  context: IconGitBranch,
  lineage: IconGitBranch,
  mail: IconFileText,
  palette: IconPalette,
  paw: IconPaw,
  portal: IconSparkles,
  rocket: IconRocket,
  role: IconUserCog,
  settings: IconSettings,
  skill: IconSparkles,
  tasks: IconCpu2,
  team: IconUsers,
  tv: IconDeviceTv,
  users: IconUsers,
}

export function DashboardIcon({ name, size = 20 }) {
  // fixture 图标名不完整时回退到通用图标，避免静态导航渲染中断。
  const Icon = iconMap[name] || IconBox
  return <Icon size={size} stroke={1.8} />
}
