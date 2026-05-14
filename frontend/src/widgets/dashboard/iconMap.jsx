import {
  IconBox,
  IconBriefcase,
  IconCalendar,
  IconChartBar,
  IconCircleDot,
  IconCode,
  IconCompass,
  IconDatabase,
  IconDeviceTv,
  IconFileText,
  IconFolder,
  IconHome,
  IconLayoutKanban,
  IconPalette,
  IconPaw,
  IconRocket,
  IconSettings,
  IconSparkles,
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
  mail: IconFileText,
  palette: IconPalette,
  paw: IconPaw,
  portal: IconSparkles,
  rocket: IconRocket,
  settings: IconSettings,
  tv: IconDeviceTv,
  users: IconUsers,
}

export function DashboardIcon({ name, size = 20 }) {
  // fixture 图标名不完整时回退到通用图标，避免静态导航渲染中断。
  const Icon = iconMap[name] || IconBox
  return <Icon size={size} stroke={1.8} />
}
