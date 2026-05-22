export const globalInteraction = {
  action: 'transition-colors duration-150 ease-out hover:!bg-dashboard-hover hover:!text-dashboard-primary',
  group: 'group transition-colors duration-150 ease-out hover:bg-dashboard-hover hover:text-dashboard-primary',
  groupText: 'transition-colors duration-150 ease-out group-hover:text-dashboard-primary',
  iconButton: 'transition-colors duration-150 ease-out hover:bg-dashboard-hover hover:text-dashboard-primary',
  surface: 'transition-colors duration-150 ease-out hover:bg-dashboard-hover hover:text-dashboard-primary',
}

export const dashboardText = {
  appName: 'text-xl font-semibold text-dashboard-text',
  pageTitle: 'text-[21px] font-semibold leading-tight text-dashboard-text',
  pageSubtitle: 'text-[12px] font-normal text-dashboard-muted',
  sectionTitle: 'text-[16px] font-semibold text-dashboard-text',
  sectionDescription: 'text-[12px] leading-none text-dashboard-muted',
  cardTitle: 'text-[16px] font-semibold leading-none text-dashboard-text',
  panelTitle: 'text-[16px] font-semibold text-dashboard-text',
  itemTitle: 'text-[13px] font-normal text-dashboard-text',
  itemTitleStrong: 'text-base font-semibold leading-snug text-dashboard-text',
  itemSource: 'text-[12px] text-dashboard-muted',
  groupTitle: 'text-[13px] font-semibold text-dashboard-text',
  body: 'text-[12px] leading-normal text-dashboard-muted',
  bodySoft: 'text-[12px] leading-normal text-dashboard-textSoft',
  caption: 'text-[12px] text-dashboard-muted',
  meta: 'text-[12px] text-dashboard-muted',
  navLabel: 'text-[14px] font-normal',
  navSection: 'text-[13px] font-semibold uppercase tracking-normal text-dashboard-text',
  action: `text-[13px] font-normal text-dashboard-text ${globalInteraction.action}`,
  actionSmall: `text-[12px] text-dashboard-text ${globalInteraction.action}`,
  cardAction: `text-[13px] font-normal leading-none text-dashboard-muted ${globalInteraction.action}`,
  toolbarAction: `text-[13px] font-normal text-dashboard-text ${globalInteraction.action}`,
  control: 'text-[13px] font-normal',
  primaryControl: 'text-[13px] font-normal text-white',
}

export const authText = {
  title: 'text-[28px] font-semibold leading-tight text-[var(--color-text-primary)]',
  subtitle: 'text-sm text-[var(--color-text-muted)]',
  label: 'text-[13px] font-normal text-[var(--color-text-label)]',
  input: 'text-sm text-[var(--color-input-text)]',
  button: 'text-[15px] font-semibold text-white',
  secondaryButton: 'text-sm font-semibold text-[var(--color-text-primary)]',
  link: 'text-[13px] font-normal text-[var(--color-brand-primary)]',
  divider: 'text-xs text-[var(--color-text-muted)]',
}
