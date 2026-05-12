import {
  BoxIcon,
  CalendarIcon,
  ChartIcon,
  CircleIcon,
  HomeIcon,
  MailIcon,
  PawIcon,
  PortalIcon,
  SettingsIcon,
  TvIcon,
} from '../../components/icons'

const iconMap = {
  box: BoxIcon,
  calendar: CalendarIcon,
  chart: ChartIcon,
  circle: CircleIcon,
  home: HomeIcon,
  mail: MailIcon,
  paw: PawIcon,
  portal: PortalIcon,
  settings: SettingsIcon,
  tv: TvIcon,
}

export function DashboardIcon({ name, size = 20 }) {
  const Icon = iconMap[name] || BoxIcon
  return <Icon size={size} />
}
