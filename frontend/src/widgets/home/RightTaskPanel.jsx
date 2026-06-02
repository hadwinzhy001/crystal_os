import { Button, Group, Stack, Text, ThemeIcon, UnstyledButton } from '@mantine/core'
import { IconChevronRight, IconFileText } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import AppCard from '../../shared/ui/AppCard'
import { AppSkeleton, AppSkeletonBlock } from '../../shared/ui/AppSkeleton'
import { globalInteraction, dashboardText } from '../../shared/ui/uiTokens'
import { taskGroups } from '../workspace/demoData'

const groupToneClasses = {
  amber: 'border-[#ffb020] bg-[#ffb020]',
  blue: 'border-[var(--dashboard-blue)] bg-[var(--dashboard-blue)]',
  pink: 'border-[#f35da2] bg-[#f35da2]',
  teal: 'border-[var(--dashboard-green)] bg-[var(--dashboard-green)]',
  violet: 'border-[#6f65f6] bg-[#6f65f6]',
}

function TaskItem({ task }) {
  const { t } = useTranslation()

  return (
    <UnstyledButton className={`grid min-h-[54px] w-full grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-2 rounded-[10px] px-0 text-left text-dashboard-textSoft ${globalInteraction.group}`}>
      <ThemeIcon className="h-8 w-8 rounded-[10px] bg-transparent text-[var(--dashboard-blue)]" variant="light">
        <IconFileText size={16} stroke={1.8} />
      </ThemeIcon>
      <Stack className="min-w-0 flex-1" gap={2}>
        <Text className={`truncate ${dashboardText.itemTitle} ${globalInteraction.groupText}`}>{t(task.titleKey)}</Text>
        <Text className={`truncate ${dashboardText.itemSource}`}>{t(task.sourceKey)}</Text>
      </Stack>
      <Text className={dashboardText.caption}>{task.time}</Text>
    </UnstyledButton>
  )
}

function TaskGroup({ group }) {
  const { t } = useTranslation()

  return (
    <Stack component="section" className="overflow-hidden border-b border-dashboard-border last:border-b-0" gap={0}>
      <Group className="min-h-[36px] gap-2">
        <span className={`h-2.5 w-2.5 rounded-full border ${groupToneClasses[group.tone]}`} aria-hidden="true" />
        <Text className={dashboardText.groupTitle}>{t(group.labelKey)}</Text>
        <Text className={`ml-auto font-semibold ${dashboardText.meta}`}>{group.count}</Text>
      </Group>
      <Stack className="gap-1 pb-2">
        {group.tasks.map((task) => <TaskItem task={task} key={task.id} />)}
      </Stack>
      <Button className={`h-8 justify-start rounded-none px-0 ${dashboardText.actionSmall}`} variant="subtle" rightSection={<IconChevronRight size={14} stroke={1.8} />}>
        {t('tasks.viewGroup', { count: group.count })}
      </Button>
    </Stack>
  )
}

function TaskPanelLoading() {
  return (
    <Stack className="h-full min-h-0 gap-0 px-4 pb-4" aria-hidden="true">
      {/* 对应 tmp/prd/dashboard/05-right-task-panel.md，loading 骨架保持与真实任务分组相同的层级，减少高度跳动。 */}
      {Array.from({ length: 4 }).map((_, index) => (
        <Stack component="section" className="min-h-0 flex-1 gap-3 border-b border-dashboard-border py-4 last:border-b-0" key={index}>
          <AppSkeleton className="h-4 w-24" variant="line" />
          <AppSkeleton className="min-h-0 flex-1 rounded-[10px]" height="100%" variant="tile" />
          <AppSkeletonBlock rows={2} />
        </Stack>
      ))}
    </Stack>
  )
}

export default function RightTaskPanel({ loading = false }) {
  const { t } = useTranslation()
  // TODO: 对应 tmp/prd/dashboard/05-right-task-panel.md 的“待我处理 (15)”，接入任务接口后由分组数据汇总。
  const pendingTaskCount = 15

  return (
    <AppCard
      className="h-full w-[var(--dashboard-right-panel-width)] shadow-none max-[1024px]:hidden"
      component="aside"
      rightSection={(
        <Button className={`h-8 rounded-[10px] px-2 ${dashboardText.cardAction}`} variant="subtle" rightSection={<IconChevronRight size={14} stroke={1.8} />}>
          {t('common.viewAll')}
        </Button>
      )}
      title={t('tasks.panelTitle')}
      titleMeta={`(${pendingTaskCount})`}
    >
      {loading ? (
        <TaskPanelLoading />
      ) : (
        <Stack className="h-full min-h-0 gap-0 overflow-y-auto px-4 pb-4">
          {/* TODO: 对应 tmp/prd/dashboard/06-implementation-plan.md 的“不实现任务详情抽屉”，后续路由可用后再打开详情。 */}
          {taskGroups.map((group) => <TaskGroup group={group} key={group.id} />)}
        </Stack>
      )}
    </AppCard>
  )
}
