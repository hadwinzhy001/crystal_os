import { Badge, Box, Group, Stack, Text, Title } from '@mantine/core'
import { IconSparkles } from '@tabler/icons-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import AppCard from '../../shared/ui/AppCard'
import OnOffSwitch from '../../shared/ui/OnOffSwitch'
import { workspaceStyles as styles } from '../../widgets/workspace/workspaceStyles'

const SYSTEM_SKILLS = [
  {
    id: 'imagegen',
    title: 'imagegen',
    descriptionKey: 'skills.system.imagegen.description',
  },
  {
    id: 'openai-docs',
    title: 'openai-docs',
    descriptionKey: 'skills.system.openaiDocs.description',
  },
  {
    id: 'plugin-creator',
    title: 'plugin-creator',
    descriptionKey: 'skills.system.pluginCreator.description',
  },
  {
    id: 'skill-creator',
    title: 'skill-creator',
    descriptionKey: 'skills.system.skillCreator.description',
  },
  {
    id: 'skill-installer',
    title: 'skill-installer',
    descriptionKey: 'skills.system.skillInstaller.description',
  },
]

export default function SkillPage() {
  const { t } = useTranslation()
  const [enabledSkills, setEnabledSkills] = useState(() => (
    Object.fromEntries(SYSTEM_SKILLS.map((skill) => [skill.id, true]))
  ))

  return (
    <Box component="section" className={styles.coreWorkspace} aria-label={t('skills.aria')}>
      <AppCard
        className="h-full"
        contentClassName="overflow-auto"
        description={t('skills.description')}
        title={t('skills.title')}
        rightSection={<Badge className="rounded-[7px] bg-dashboard-icon px-2.5 py-1 text-[11px] font-semibold text-dashboard-primary">{t('skills.systemBadge')}</Badge>}
      >
        <Stack className="p-5" gap={16}>
          <Box className="rounded-[8px] border border-dashboard-border bg-dashboard-control px-4 py-3">
            <Text className="m-0 text-[13px] leading-5 text-dashboard-textSoft">
              {t('skills.systemSource')}
            </Text>
          </Box>

          <Box className="grid grid-cols-1 gap-3 xl:grid-cols-2">
            {SYSTEM_SKILLS.map((skill) => (
              <Box
                className="rounded-[8px] border border-dashboard-border bg-dashboard-card px-4 py-4 shadow-[0_8px_22px_rgba(30,44,80,0.04)]"
                key={skill.id}
              >
                <Group align="flex-start" justify="space-between" gap={16} wrap="nowrap">
                  <Group align="flex-start" gap={12} wrap="nowrap">
                    <Box className="mt-0.5 flex h-9 w-9 flex-none items-center justify-center rounded-[8px] bg-dashboard-icon text-dashboard-primary">
                      <IconSparkles size={18} stroke={1.8} />
                    </Box>
                    <Stack gap={6}>
                      <Group gap={8} wrap="wrap">
                        <Title order={3} className="m-0 text-[15px] font-semibold leading-5 text-dashboard-text">{skill.title}</Title>
                        <Badge className="rounded-[6px] bg-dashboard-active px-2 py-0.5 text-[10px] font-semibold text-dashboard-primary">
                          {t('skills.systemLabel')}
                        </Badge>
                      </Group>
                      <Text className="m-0 text-[13px] leading-5 text-dashboard-muted">{t(skill.descriptionKey)}</Text>
                    </Stack>
                  </Group>
                  <OnOffSwitch
                    aria-label={t('skills.enabledAria', { name: skill.title })}
                    checked={enabledSkills[skill.id] ?? true}
                    onChange={(checked) => {
                      setEnabledSkills((current) => ({
                        ...current,
                        [skill.id]: checked,
                      }))
                    }}
                  />
                </Group>
              </Box>
            ))}
          </Box>
        </Stack>
      </AppCard>
    </Box>
  )
}
