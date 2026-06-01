import { ActionIcon, Group, Menu, Tooltip } from '@mantine/core'

export const appDataTableStyles = {
  actionIcon: 'text-dashboard-muted',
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
