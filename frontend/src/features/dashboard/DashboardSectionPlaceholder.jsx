import { Box, Button, Group, Paper, SimpleGrid, Text, ThemeIcon, Title } from '@mantine/core'
import { IconChevronRight } from '@tabler/icons-react'
import { AppSkeleton, AppSkeletonBlock } from '../../components/ui/AppSkeleton'
import styles from './DashboardSectionPlaceholder.module.css'

export default function DashboardSectionPlaceholder({ section }) {
  // Larger placeholder sections reserve space for future analytical widgets.
  const isLarge = section.height === 'large'

  return (
    <Paper component="article" className={`${styles.section} ${styles[section.height]}`}>
      <Group component="header" className={styles.header}>
        <Group className={styles.headingGroup}>
          <ThemeIcon className={styles.index} variant="light">{section.index}</ThemeIcon>
          <Title order={2} className={styles.title}>{section.title}</Title>
          <Text className={styles.description}>{section.description}</Text>
        </Group>
        <Button className={styles.action} variant="subtle" rightSection={<IconChevronRight size={15} stroke={1.8} />}>
          {section.actionLabel}
        </Button>
      </Group>

      {/* Skeleton-only body keeps the dashboard composition stable while real widgets are pending. */}
      <Box className={`${styles.body} ${isLarge ? styles.bodyLarge : styles.bodyCompact}`} aria-hidden="true">
        <AppSkeleton className={styles.barSkeleton} height="100%" variant="bar" />
        <SimpleGrid className={styles.skeletonGrid} cols={3}>
          <AppSkeleton className={styles.tileSkeleton} height="100%" variant="tile" />
          <AppSkeleton className={styles.tileSkeleton} height="100%" variant="tile" />
          <AppSkeleton className={styles.tileSkeleton} height="100%" variant="tile" />
        </SimpleGrid>
        {isLarge && <AppSkeletonBlock className={styles.skeletonBlock} rows={3} />}
      </Box>
    </Paper>
  )
}
