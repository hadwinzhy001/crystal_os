import { Badge, Box, Group, Stack, Tabs, Text, Title } from '@mantine/core'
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

const SPACE_SKILLS = []

export default function SkillPage() {
  const { t } = useTranslation()
  const [enabledSkills, setEnabledSkills] = useState(() => (
    Object.fromEntries(SYSTEM_SKILLS.map((skill) => [skill.id, true]))
  ))

  const renderSkillCards = (skills, label) => (
    <Box className="grid grid-cols-1 gap-3 xl:grid-cols-2">
      {skills.map((skill) => (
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
                    {label}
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
  )

  return (
    <Box component="section" className={styles.coreWorkspace} aria-label={t('skills.aria')}>
      <AppCard
        className="h-full"
        contentClassName="overflow-auto"
        description={t('skills.description')}
        title={t('skills.title')}
      >
        <Stack className="p-5" gap={16}>
          <Tabs
            color="var(--dashboard-primary)"
            defaultValue="system"
            variant="default"
            classNames={{
              list: 'border-dashboard-border',
              tab: 'h-10 px-0 text-[14px] font-semibold text-dashboard-muted data-[active=true]:text-dashboard-primary [&+button]:ml-8',
            }}
          >
            <Tabs.List>
              <Tabs.Tab value="system">{t('skills.tabs.system')}</Tabs.Tab>
              <Tabs.Tab value="space">{t('skills.tabs.space')}</Tabs.Tab>
            </Tabs.List>

            <Tabs.Panel value="system" className="pt-4">
              <Stack gap={16}>
                <Box className="rounded-[8px] border border-dashboard-border bg-dashboard-control px-4 py-3">
                  <Text className="m-0 text-[13px] leading-5 text-dashboard-textSoft">
                    {t('skills.systemSource')}
                  </Text>
                </Box>
                {renderSkillCards(SYSTEM_SKILLS, t('skills.systemLabel'))}
              </Stack>
            </Tabs.Panel>

            <Tabs.Panel value="space" className="pt-4">
              {SPACE_SKILLS.length > 0 ? (
                renderSkillCards(SPACE_SKILLS, t('skills.spaceLabel'))
              ) : (
                <Box className="rounded-[8px] border border-dashed border-dashboard-border bg-dashboard-control px-4 py-8 text-center">
                  <Text className="m-0 text-[14px] font-semibold text-dashboard-textSoft">{t('skills.spaceEmptyTitle')}</Text>
                  <Text className="mx-auto mt-2 max-w-[520px] text-[13px] leading-5 text-dashboard-muted">{t('skills.spaceEmptyDescription')}</Text>
                </Box>
              )}
            </Tabs.Panel>
          </Tabs>
        </Stack>
      </AppCard>
    </Box>
  )
}
