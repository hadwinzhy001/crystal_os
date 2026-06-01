import { Badge, Box, Text, ThemeIcon, UnstyledButton } from '@mantine/core'

export function ProductNavItem({ active = false, badge = '', collapsed = false, colorClass = '', icon, label, onClick, styles }) {
  return (
    <UnstyledButton
      className={`${styles.navItem} ${collapsed ? styles.navItemCollapsed : ''} ${active ? styles.active : ''}`}
      type="button"
      onClick={onClick}
    >
      {icon ? (
        <ThemeIcon className={`${styles.navIcon} ${colorClass}`} variant="light">
          {icon}
        </ThemeIcon>
      ) : null}
      <Text className={`${styles.navLabel} ${collapsed ? styles.navLabelCollapsed : ''}`}>{label}</Text>
      {badge ? <Badge className={styles.badge}>{badge}</Badge> : null}
    </UnstyledButton>
  )
}

export function ProductNavSection({ ariaLabel, collapsed = false, items, onSelect, renderIcon, resolveLabel, styles }) {
  return (
    <Box component="nav" className={styles.navSection} aria-label={ariaLabel}>
      {items.map((item) => (
        <ProductNavItem
          active={item.active}
          badge={item.badge}
          collapsed={collapsed}
          colorClass={item.color ? styles[item.color] : ''}
          icon={renderIcon?.(item)}
          item={item}
          key={item.id}
          label={resolveLabel?.(item) || item.label}
          onClick={() => onSelect?.(item)}
          styles={styles}
        />
      ))}
    </Box>
  )
}
