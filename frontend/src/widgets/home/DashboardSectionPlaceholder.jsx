import { Box, Button } from '@mantine/core'
import { IconChevronRight } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import AppCard from '../../shared/ui/AppCard'
import { CardSkeletonContent } from '../../shared/ui/AppSkeleton'
import { dashboardText } from '../../shared/ui/uiTokens'

export default function DashboardSectionPlaceholder({ section }) {
  const { t } = useTranslation()

  return (
    <AppCard
      className="flex-1"
      description={t(section.descriptionKey)}
      rightSection={(
        <Button className={`h-8 rounded-[10px] px-2 ${dashboardText.cardAction}`} variant="subtle" rightSection={<IconChevronRight size={15} stroke={1.8} />}>
          {t('common.viewAll')}
        </Button>
      )}
      title={t(section.titleKey)}
    >

      {/* 对应 tmp/prd/dashboard/04-workspace.md：当前阶段只展示统一的默认骨架，不填真实业务明细。 */}
      <Box className="h-full min-h-0 overflow-hidden p-3" aria-hidden="true">
        <CardSkeletonContent />
      </Box>
    </AppCard>
  )
}
