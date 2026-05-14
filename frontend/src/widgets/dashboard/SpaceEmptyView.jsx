import { Box, Button, Group, Paper, Stack, Text, ThemeIcon, Title } from '@mantine/core'
import { IconBox, IconChevronLeft, IconPlus } from '@tabler/icons-react'
import styles from './Workspace.module.css'

export default function SpaceEmptyView({ space, onBack }) {
  return (
    <Box component="section" className={styles.spaceWorkspace} aria-label={`${space.name} space`}>
      <Paper component="article" className={styles.spaceEmpty}>
        <Group className={styles.spaceHeader}>
          <Button
            className={styles.backButton}
            variant="subtle"
            leftSection={<IconChevronLeft size={16} stroke={1.8} />}
            onClick={onBack}
          >
            Home
          </Button>
          <Text className={styles.spaceStatus}>{space.status}</Text>
        </Group>

        <Stack className={styles.spaceBody} gap={12}>
          <ThemeIcon className={styles.spaceIcon} variant="light">
            <IconBox size={28} stroke={1.8} />
          </ThemeIcon>
          <Title order={2} className={styles.spaceTitle}>{space.name}</Title>
          <Text className={styles.spaceDescription}>
            {space.description || '这个 Space 还没有接入内容模块。'}
          </Text>
          {/* TODO: 先不要实现 context 映射；后续确认 Space 与 context 的关系后，再在这里加载对应上下文。 */}
          <Button className={styles.spacePrimaryAction} leftSection={<IconPlus size={18} stroke={1.8} />}>
            Add Input
          </Button>
        </Stack>
      </Paper>
    </Box>
  )
}
