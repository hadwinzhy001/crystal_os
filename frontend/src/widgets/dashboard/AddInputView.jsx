import { useEffect, useRef, useState } from 'react'
import { Badge, Box, Button, Group, Stack, Table, Text, ThemeIcon, Title } from '@mantine/core'
import { IconChevronLeft, IconFileText, IconUpload } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import AppCard from '../../shared/ui/AppCard'
import { dashboardText } from '../../shared/ui/uiTokens'
import { workspaceStyles as styles } from './workspaceStyles'

function formatSize(size) {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / 1024 / 1024).toFixed(1)} MB`
}

function formatTime(timestamp) {
  if (!timestamp) return '-'
  return new Date(timestamp * 1000).toLocaleString()
}

export default function AddInputView({ onBack, onListInputs, onUploadInput }) {
  const fileInputRef = useRef(null)
  const [inputs, setInputs] = useState([])
  const [loading, setLoading] = useState(true)
  const { t } = useTranslation()

  async function loadInputs() {
    setLoading(true)
    try {
      const nextInputs = await onListInputs()
      setInputs(nextInputs)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadInputs()
  }, [])

  async function handleFileChange(event) {
    const [file] = Array.from(event.currentTarget.files || [])
    event.currentTarget.value = ''

    if (!file) return

    try {
      await onUploadInput(file)
      await loadInputs()
    } catch {
      // Notification is handled by the parent upload flow.
    }
  }

  return (
    <Box component="section" className={`min-h-0 overflow-hidden ${styles.pageFrame} max-[1024px]:overflow-auto`} aria-label={t('inputs.aria')}>
      <AppCard
        className="h-full"
        leftSection={(
          <Button
            className="h-[34px] rounded-[10px] text-[13px] text-dashboard-textSoft"
            variant="subtle"
            leftSection={<IconChevronLeft size={16} stroke={1.8} />}
            onClick={onBack}
          >
            {t('common.home')}
          </Button>
        )}
        rightSection={<Badge variant="light">{t('inputs.badge')}</Badge>}
        title={t('common.addInput')}
      >

        <Stack className="min-h-0 overflow-auto p-4" gap={16}>
          <Box component="section" className="rounded-[10px] border border-dashboard-border bg-dashboard-panel p-4">
            <Group className="items-center justify-between gap-4 max-[1024px]:flex-col max-[1024px]:items-start">
              <Group gap={12}>
                <ThemeIcon className="h-[58px] w-[58px] rounded-[10px] bg-dashboard-icon text-dashboard-primary" variant="light">
                  <IconUpload size={28} stroke={1.8} />
                </ThemeIcon>
                <Stack gap={3}>
                  <Title order={2} className="m-0 text-2xl font-semibold leading-tight text-dashboard-text">{t('common.addInput')}</Title>
                  <Text className="max-w-[460px] text-sm leading-relaxed text-dashboard-muted">
                    {t('inputs.description')}
                  </Text>
                </Stack>
              </Group>
              <input
                ref={fileInputRef}
                className="hidden"
                type="file"
                onChange={handleFileChange}
              />
              <Button className={`h-[38px] w-[136px] rounded-[10px] bg-gradient-to-br from-[#6473ff] to-[#5967f3] ${dashboardText.primaryControl} shadow-[0_10px_20px_rgba(89,103,243,0.18)]`} leftSection={<IconUpload size={18} stroke={1.8} />} onClick={() => fileInputRef.current?.click()}>
                {t('inputs.uploadFile')}
              </Button>
            </Group>
          </Box>

          <Box component="section" className="rounded-[10px] border border-dashboard-border bg-dashboard-panel p-4">
            <Group className="items-center justify-between gap-4 max-[1024px]:flex-col max-[1024px]:items-start">
              <Stack gap={2}>
                <Title order={3} className={`m-0 ${dashboardText.sectionTitle}`}>{t('inputs.listTitle')}</Title>
                <Text className={dashboardText.sectionDescription}>{t('inputs.listDescription')}</Text>
              </Stack>
              <Button variant="subtle" loading={loading} onClick={loadInputs}>{t('common.refresh')}</Button>
            </Group>

            <Table className="mt-3.5 text-xs text-dashboard-textSoft [&_th]:text-[11px] [&_th]:font-semibold [&_th]:uppercase [&_th]:text-[var(--dashboard-muted-strong)]" striped highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{t('inputs.table.name')}</Table.Th>
                  <Table.Th>{t('inputs.table.path')}</Table.Th>
                  <Table.Th>{t('inputs.table.size')}</Table.Th>
                  <Table.Th>{t('inputs.table.modified')}</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {inputs.length ? inputs.map((input) => (
                  <Table.Tr key={input.relative_path}>
                    <Table.Td>
                      <Group gap={8}>
                        <IconFileText size={16} stroke={1.8} />
                        <Text className={`max-w-[260px] overflow-hidden text-ellipsis whitespace-nowrap ${dashboardText.itemTitle}`}>{input.filename}</Text>
                      </Group>
                    </Table.Td>
                    <Table.Td>{input.relative_path}</Table.Td>
                    <Table.Td>{formatSize(input.size)}</Table.Td>
                    <Table.Td>{formatTime(input.modified_at)}</Table.Td>
                  </Table.Tr>
                )) : (
                  <Table.Tr>
                    <Table.Td colSpan={4}>
                      <Text className={dashboardText.sectionDescription}>{loading ? t('inputs.loading') : t('inputs.empty')}</Text>
                    </Table.Td>
                  </Table.Tr>
                )}
              </Table.Tbody>
            </Table>
          </Box>
        </Stack>
      </AppCard>
    </Box>
  )
}
