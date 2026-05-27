import { ActionIcon, Box, Group, Menu, Pagination, Select, Table, Tooltip } from '@mantine/core'

export const appDataTableStyles = {
  shell: 'ui-glass ui-scrollbar w-full rounded-[8px] border border-dashboard-border bg-dashboard-card shadow-dashboard',
  table: 'w-full min-w-0 text-[13px] text-dashboard-textSoft',
  headerRow: 'border-b border-dashboard-border bg-dashboard-card',
  headerCell: 'px-2 py-3 text-left text-[12px] font-normal text-dashboard-muted',
  row: 'border-b border-dashboard-border transition-colors duration-150 last:border-b-0 hover:!bg-dashboard-hover',
  selectedRow: 'border-b border-dashboard-border bg-dashboard-active last:border-b-0',
  cell: 'px-2 py-4 text-[13px] font-normal',
  actionIcon: 'text-dashboard-muted',
  footer: 'mt-auto justify-end gap-3 pb-1 max-[720px]:items-start',
  pageSizeInput: 'rounded-[7px] border border-dashboard-border bg-dashboard-control py-1.5 text-[13px] font-normal text-dashboard-text placeholder:text-dashboard-muted',
}

export function AppDataTableShell({ children, className = '' }) {
  return (
    <Box className={`${appDataTableStyles.shell} ${className}`}>
      {children}
    </Box>
  )
}

export function AppDataTable({ children, className = '', ...props }) {
  return (
    <Table className={`${appDataTableStyles.table} ${className}`} verticalSpacing={0} {...props}>
      {children}
    </Table>
  )
}

export function AppDataTableHeaderRow({ children, className = '' }) {
  return (
    <Table.Tr className={`${appDataTableStyles.headerRow} ${className}`}>
      {children}
    </Table.Tr>
  )
}

export function AppDataTableHeaderCell({ children, className = '', align = 'left' }) {
  return (
    <Table.Th className={`${appDataTableStyles.headerCell} ${align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left'} ${className}`}>
      {children}
    </Table.Th>
  )
}

export function AppDataTableRow({ children, className = '', selected = false }) {
  return (
    <Table.Tr className={`${selected ? appDataTableStyles.selectedRow : appDataTableStyles.row} ${className}`}>
      {children}
    </Table.Tr>
  )
}

export function AppDataTableCell({ children, className = '', align = 'left', nowrap = false, ...props }) {
  const alignClass = align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left'
  return (
    <Table.Td className={`${appDataTableStyles.cell} ${alignClass} ${nowrap ? 'whitespace-nowrap' : ''} ${className}`} {...props}>
      {children}
    </Table.Td>
  )
}

export function AppDataTableActions({ actions = [], inlineActions = [], menuLabel = 'More actions', menuTrigger }) {
  return (
    <Group className="justify-start" gap={4} wrap="nowrap">
      {inlineActions.map((action) => (
        <Tooltip key={action.key} label={action.label}>
          <ActionIcon
            aria-label={action.label}
            className={action.className || appDataTableStyles.actionIcon}
            color={action.color}
            onClick={action.onClick}
            radius={7}
            size={28}
            variant="subtle"
          >
            {action.icon}
          </ActionIcon>
        </Tooltip>
      ))}

      {actions.length ? (
        <Menu position="bottom-end" shadow="md">
          <Menu.Target>
            <ActionIcon aria-label={menuLabel} className={appDataTableStyles.actionIcon} radius={7} size={28} variant="subtle">
              {menuTrigger}
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            {actions.map((action) => (
              <Menu.Item color={action.color} key={action.key} leftSection={action.menuIcon || action.icon} onClick={action.onClick}>
                {action.label}
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
      ) : null}
    </Group>
  )
}

export function AppDataTablePagination({
  label,
  onPageChange,
  onPageSizeChange,
  page,
  pageSize,
  pageSizeData,
  totalPages,
  totalText,
}) {
  return (
    <Group className={appDataTableStyles.footer} wrap="wrap">
      <Group gap={12} wrap="wrap">
        <Pagination radius={7} size="sm" total={totalPages} value={page} onChange={onPageChange} />
        <Select
          aria-label={label}
          className="w-[104px] shrink-0"
          classNames={{ input: appDataTableStyles.pageSizeInput }}
          data={pageSizeData}
          value={pageSize}
          onChange={onPageSizeChange}
        />
        {totalText}
      </Group>
    </Group>
  )
}
