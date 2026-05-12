import {
  IconBox,
  IconCalendar,
  IconChartBar,
  IconCircleDot,
  IconDeviceTv,
  IconFileText,
  IconHome,
  IconPaw,
  IconSettings,
  IconSparkles,
} from '@tabler/icons-react'

const iconMap = {
  box: IconBox,
  calendar: IconCalendar,
  chart: IconChartBar,
  circle: IconCircleDot,
  home: IconHome,
  mail: IconFileText,
  paw: IconPaw,
  portal: IconSparkles,
  settings: IconSettings,
  tv: IconDeviceTv,
}

export function DashboardIcon({ name, size = 20 }) {
  const Icon = iconMap[name] || IconBox
  return <Icon size={size} stroke={1.8} />
}
