import { Box, Button, Stack, Text, ThemeIcon, Title } from '@mantine/core'
import { IconBox, IconChevronLeft, IconPlus } from '@tabler/icons-react'
import AppCard from '../../shared/ui/AppCard'
import { workspaceStyles as styles } from './workspaceStyles'

export default function SpaceEmptyView({ space, onBack }) {
  return (
    <Box component="section" className={styles.spaceWorkspace} aria-label={`${space.name} space`}>
      <AppCard
        className="h-full"
        leftSection={(
          <Button
            className={styles.backButton}
            variant="subtle"
            leftSection={<IconChevronLeft size={16} stroke={1.8} />}
            onClick={onBack}
          >
            Home
          </Button>
        )}
        rightSection={<Text className={styles.spaceStatus}>{space.status}</Text>}
        title={space.name}
      >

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
      </AppCard>
    </Box>
  )
}
