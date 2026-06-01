import { useEffect, useMemo, useState } from 'react'
import {
  Button,
  FileInput,
  Group,
  MultiSelect,
  Paper,
  ScrollArea,
  Select,
  SimpleGrid,
  Stack,
  Tabs,
  Text,
  TextInput,
  Textarea,
  Title,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconAlertTriangle, IconCheck, IconDatabase, IconInfoCircle, IconLoader2, IconPhotoScan, IconRefresh, IconSend, IconX } from '@tabler/icons-react'
import { DataTable } from 'mantine-datatable'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'
import { DEFAULT_HARNESS_AGENT_ID, DEFAULT_HARNESS_APPROVAL_MODE, DEFAULT_HARNESS_SPACE_ID, useHarnessWorkbench } from '../entities/harness/useHarnessWorkbench'
import { buildMessageGroups, ChatMessageGroup, ChatTypingIndicator } from '../widgets/dashboard/WorkbenchView'
import MarkdownContent from '../shared/ui/MarkdownContent'
import ThemeToggle from '../shared/ui/ThemeToggle'
import useNavigateBack from '../shared/navigation/useNavigateBack'
import { testPageStyles as styles } from './testPageStyles'

const API_BASE = import.meta.env.VITE_API_BASE || ''

async function requestJson(path, options) {
  const response = await fetch(`${API_BASE}/api/platform${path}`, options)
  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(data.detail || 'Request failed')
  }

  return data
}

function authHeaders() {
  const token = localStorage.getItem('token') || ''
  return token ? { Authorization: `Bearer ${token}` } : {}
}

async function requestOcrJson(path, options = {}) {
  return requestJson(path, {
    ...options,
    headers: {
      ...authHeaders(),
      ...(options.headers || {}),
    },
  })
}

async function requestOcrRecognize({ file, provider, textDetectionModel, textRecognitionModel, textDetLimitSideLen }) {
  const form = new FormData()
  form.append('file', file)
  const params = new URLSearchParams()
  if (provider) params.set('provider', provider)
  if (textDetectionModel) params.set('text_detection_model_name', textDetectionModel)
  if (textRecognitionModel) params.set('text_recognition_model_name', textRecognitionModel)
  if (textDetLimitSideLen) {
    params.set('text_det_limit_side_len', String(textDetLimitSideLen))
    params.set('text_det_limit_type', 'max')
  }

  const response = await fetch(`${API_BASE}/api/platform/ocr/recognize${params.toString() ? `?${params}` : ''}`, {
    method: 'POST',
    headers: authHeaders(),
    body: form,
  })
  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(data.detail || 'OCR request failed')
  }

  return data
}

function showLoadingNotification(t) {
  const id = 'test-loading-notification'

  notifications.show({
    id,
    loading: true,
    title: t('test.notifications.loadingTitle'),
    message: t('test.notifications.loadingMessage'),
    autoClose: false,
    withCloseButton: false,
  })

  window.setTimeout(() => {
    notifications.update({
      id,
      color: 'green',
      icon: <IconCheck size={18} />,
      loading: false,
      title: t('test.notifications.loadingDoneTitle'),
      message: t('test.notifications.loadingDoneMessage'),
      autoClose: 2500,
      withCloseButton: true,
    })
  }, 1400)
}

function getNotificationCases(t) {
  return [{
    label: t('test.notifications.successLabel'),
    description: t('test.notifications.successDescription'),
    action: () => notifications.show({
      color: 'green',
      icon: <IconCheck size={18} />,
      title: t('notifications.createSpaceSuccessTitle'),
      message: 'HomeClaw',
    }),
  },
  {
    label: t('test.notifications.errorLabel'),
    description: t('test.notifications.errorDescription'),
    action: () => notifications.show({
      color: 'red',
      icon: <IconX size={18} />,
      title: t('notifications.spacesLoadFailedTitle'),
      message: t('notifications.spacesLoadFailedMessage'),
    }),
  },
  {
    label: t('test.notifications.warningLabel'),
    description: t('test.notifications.warningDescription'),
    action: () => notifications.show({
      color: 'yellow',
      icon: <IconAlertTriangle size={18} />,
      title: t('test.notifications.expiringTitle'),
      message: t('test.notifications.expiringMessage'),
    }),
  },
  {
    label: t('test.notifications.infoLabel'),
    description: t('test.notifications.infoDescription'),
    action: () => notifications.show({
      color: 'blue',
      icon: <IconInfoCircle size={18} />,
      title: t('test.notifications.syncTitle'),
      message: t('test.notifications.syncMessage'),
    }),
  },
  {
    label: t('test.notifications.loadingLabel'),
    description: t('test.notifications.loadingDescription'),
    action: () => showLoadingNotification(t),
  },
  {
    label: t('test.notifications.persistentLabel'),
    description: t('test.notifications.persistentDescription'),
    action: () => notifications.show({
      color: 'gray',
      icon: <IconLoader2 size={18} />,
      title: t('test.notifications.persistentTitle'),
      message: t('test.notifications.persistentMessage'),
      autoClose: false,
    }),
  },
  {
    label: t('test.notifications.longCopyLabel'),
    description: t('test.notifications.longCopyDescription'),
    action: () => notifications.show({
      color: 'grape',
      title: t('test.notifications.longTitle'),
      message: t('test.notifications.longMessage'),
    }),
  },
  {
    label: t('test.notifications.cleanAllLabel'),
    description: t('test.notifications.cleanAllDescription'),
    action: () => notifications.clean(),
  },
  ]
}

function ValueCell({ value }) {
  if (value === null || value === undefined) {
    return <Text className={styles.nullValue}>NULL</Text>
  }

  if (typeof value === 'object') {
    return JSON.stringify(value)
  }

  return String(value)
}

function ResultTable({ columns = [], rows = [] }) {
  const { t } = useTranslation()

  if (!columns.length) {
    return <Text className={styles.emptyState}>{t('test.database.noColumns')}</Text>
  }

  const records = rows.map((row, rowIndex) => ({ id: rowIndex, values: row }))

  return (
    <ScrollArea className={styles.tableScroll} type="auto" offsetScrollbars scrollbarSize={8}>
      <DataTable
        idAccessor="id"
        className={styles.dataTable}
        columns={columns.map((column, index) => ({
          accessor: `column_${index}`,
          title: column,
          render: ({ values }) => <ValueCell value={values[column]} />,
        }))}
        highlightOnHover
        noRecordsText={t('common.noRows')}
        records={records}
        striped
        withColumnBorders
        withTableBorder
      />
    </ScrollArea>
  )
}

function DatabaseTab() {
  const [tables, setTables] = useState([])
  const [selectedTable, setSelectedTable] = useState('')
  const [schema, setSchema] = useState(null)
  const [indexes, setIndexes] = useState([])
  const [preview, setPreview] = useState({ columns: [], rows: [] })
  const [sql, setSql] = useState('SELECT * FROM spaces LIMIT 50;')
  const [queryResult, setQueryResult] = useState({ columns: [], rows: [] })
  const [loading, setLoading] = useState(false)
  const { t } = useTranslation()

  const tableOptions = useMemo(() => tables.map((table) => ({ value: table, label: table })), [tables])

  useEffect(() => {
    async function loadTables() {
      try {
        const data = await requestJson('/dev/db/tables')
        setTables(data.tables)
        setSelectedTable((current) => current || data.tables[0] || '')
      } catch (error) {
        notifications.show({ color: 'red', title: t('test.database.tablesLoadFailed'), message: error.message })
      }
    }

    loadTables()
  }, [])

  useEffect(() => {
    if (!selectedTable) return

    async function loadTable() {
      setLoading(true)
      try {
        const [schemaData, indexData, rowsData] = await Promise.all([
          requestJson(`/dev/db/tables/${encodeURIComponent(selectedTable)}/schema`),
          requestJson(`/dev/db/tables/${encodeURIComponent(selectedTable)}/indexes`),
          requestJson(`/dev/db/tables/${encodeURIComponent(selectedTable)}/rows?limit=50`),
        ])
        setSchema(schemaData)
        setIndexes(indexData.indexes || [])
        setPreview(rowsData)
      } catch (error) {
        notifications.show({ color: 'red', title: t('test.database.tableLoadFailed'), message: error.message })
      } finally {
        setLoading(false)
      }
    }

    loadTable()
  }, [selectedTable])

  async function runSql() {
    setLoading(true)
    try {
      const data = await requestJson('/dev/db/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql, limit: 200 }),
      })
      setQueryResult(data)
      notifications.show({ color: 'green', title: t('test.database.sqlSuccess'), message: t('test.database.rowsReturned', { count: data.rows.length }) })
    } catch (error) {
      notifications.show({ color: 'red', title: t('test.database.sqlFailed'), message: error.message })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Stack gap={16}>
      <Paper className={styles.dbPanel}>
        <Group className={styles.panelHeader}>
          <Stack gap={2}>
            <Text className={styles.panelTitle}>{t('test.database.tables')}</Text>
            <Text className={styles.panelSubtitle}>{t('test.database.tablesDescription')}</Text>
          </Stack>
          <Select
            className={styles.tableSelect}
            data={tableOptions}
            loading={loading}
            value={selectedTable}
            onChange={(value) => setSelectedTable(value || '')}
            searchable
            placeholder={t('test.database.selectTable')}
          />
        </Group>

        <Stack gap={14}>
          <Paper className={styles.innerPanel}>
            <Text className={styles.innerTitle}>{t('test.database.schema')}</Text>
            {schema?.comment ? <Text className={styles.panelSubtitle}>{schema.comment}</Text> : null}
            <ResultTable
              columns={['name', 'type', 'nullable', 'default', 'comment']}
              rows={schema?.columns || []}
            />
          </Paper>
          <Paper className={styles.innerPanel}>
            <Text className={styles.innerTitle}>{t('test.database.indexes')}</Text>
            <ResultTable
              columns={['name', 'definition']}
              rows={indexes}
            />
          </Paper>
          <Paper className={styles.innerPanel}>
            <Text className={styles.innerTitle}>{t('test.database.preview')} {loading ? '...' : ''}</Text>
            <ResultTable columns={preview.columns} rows={preview.rows} />
          </Paper>
        </Stack>
      </Paper>

      <Paper className={styles.dbPanel}>
        <Group className={styles.panelHeader}>
          <Stack gap={2}>
            <Text className={styles.panelTitle}>{t('test.database.readOnlySql')}</Text>
            <Text className={styles.panelSubtitle}>{t('test.database.readOnlyDescription')}</Text>
          </Stack>
          <Button onClick={runSql} loading={loading} leftSection={<IconDatabase size={17} stroke={1.8} />}>
            {t('test.database.runSql')}
          </Button>
        </Group>

        <Textarea
          classNames={{ input: styles.sqlInput }}
          loading={loading}
          value={sql}
          autosize
          minRows={5}
          maxRows={12}
          onChange={(event) => setSql(event.currentTarget.value)}
        />

        <Paper className={styles.queryResult}>
          <Text className={styles.innerTitle}>{t('test.database.queryResult')}</Text>
          <ResultTable columns={queryResult.columns} rows={queryResult.rows} />
        </Paper>
      </Paper>
    </Stack>
  )
}

function NotificationsTab() {
  const { t } = useTranslation()
  const navigateBack = useNavigateBack()
  const notificationCases = getNotificationCases(t)

  return (
    <Stack gap={24}>
      <SimpleGrid minColWidth="220px" spacing={14}>
        {notificationCases.map((item) => (
          <Paper className={styles.caseCard} key={item.label}>
            <Stack gap={10}>
              <Stack gap={2}>
                <Text className={styles.caseTitle}>{item.label}</Text>
                <Text className={styles.caseDescription}>{item.description}</Text>
              </Stack>
              <Button className={styles.caseButton} variant="light" onClick={item.action}>
                {t('common.trigger')}
              </Button>
            </Stack>
          </Paper>
        ))}
      </SimpleGrid>

      <Group className={styles.footer}>
        <Button className="hover:!bg-transparent" variant="subtle" onClick={navigateBack}>{t('common.backToApp')}</Button>
        <Button variant="subtle" color="red" onClick={() => notifications.cleanQueue()}>{t('common.clearQueue')}</Button>
      </Group>
    </Stack>
  )
}

const OCR_PROVIDER_OPTIONS = [
  { value: 'paddleocr', label: 'PaddleOCR PP-OCRv5' },
]

const PADDLEOCR_DET_MODEL_OPTIONS = [
  { value: 'PP-OCRv5_mobile_det', label: 'PP-OCRv5 mobile det' },
  { value: 'PP-OCRv5_server_det', label: 'PP-OCRv5 server det' },
]

const PADDLEOCR_REC_MODEL_OPTIONS = [
  { value: 'PP-OCRv5_mobile_rec', label: 'PP-OCRv5 mobile rec' },
  { value: 'PP-OCRv5_server_rec', label: 'PP-OCRv5 server rec' },
]

const PADDLEOCR_DET_SIZE_OPTIONS = [
  { value: '960', label: '960 px' },
  { value: '1280', label: '1280 px' },
  { value: '1600', label: '1600 px' },
  { value: '2048', label: '2048 px' },
]

function providerRows(capabilities) {
  return Object.entries(capabilities?.providers || {}).map(([name, provider]) => ({
    provider: name,
    available: provider.available ? 'yes' : 'no',
    running: provider.running ? 'yes' : 'no',
    deployment: provider.deployment || '-',
    detail: provider.model || provider.path || provider.package || (provider.languages?.join(', ') || '-'),
  }))
}

function OCRTab() {
  const { t } = useTranslation()
  const [provider, setProvider] = useState('paddleocr')
  const [file, setFile] = useState(null)
  const [textDetectionModel, setTextDetectionModel] = useState('PP-OCRv5_mobile_det')
  const [textRecognitionModel, setTextRecognitionModel] = useState('PP-OCRv5_mobile_rec')
  const [textDetLimitSideLen, setTextDetLimitSideLen] = useState('1280')
  const [previewUrl, setPreviewUrl] = useState('')
  const [capabilities, setCapabilities] = useState(null)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const rawResultJson = result ? JSON.stringify(result, null, 2) : ''

  useEffect(() => {
    if (!file) {
      setPreviewUrl('')
      return undefined
    }

    const nextUrl = URL.createObjectURL(file)
    setPreviewUrl(nextUrl)
    return () => URL.revokeObjectURL(nextUrl)
  }, [file])

  useEffect(() => {
    refreshCapabilities()
  }, [])

  async function refreshCapabilities() {
    setLoading(true)
    try {
      setCapabilities(await requestOcrJson('/ocr/capabilities'))
    } catch (error) {
      notifications.show({ color: 'red', title: t('test.ocr.capabilitiesFailed'), message: error.message })
    } finally {
      setLoading(false)
    }
  }

  async function changeProviderState(action) {
    setLoading(true)
    try {
      const data = await requestOcrJson(`/ocr/providers/${encodeURIComponent(provider)}/${action}`, { method: 'POST' })
      notifications.show({
        color: data.available === false ? 'yellow' : 'green',
        title: action === 'start' ? t('test.ocr.startDone') : t('test.ocr.stopDone'),
        message: `${data.provider}: ${data.running ? 'running' : 'stopped'}`,
      })
      await refreshCapabilities()
    } catch (error) {
      notifications.show({ color: 'red', title: t('test.ocr.lifecycleFailed'), message: error.message })
    } finally {
      setLoading(false)
    }
  }

  async function recognize() {
    if (!file) {
      notifications.show({ color: 'yellow', title: t('test.ocr.fileRequired'), message: t('test.ocr.fileRequiredMessage') })
      return
    }

    setLoading(true)
    const startedAt = performance.now()
    try {
      const data = await requestOcrRecognize({
        file,
        provider,
        textDetectionModel: provider === 'paddleocr' ? textDetectionModel : '',
        textRecognitionModel: provider === 'paddleocr' ? textRecognitionModel : '',
        textDetLimitSideLen: provider === 'paddleocr' ? textDetLimitSideLen : '',
      })
      const durationMs = Math.round(performance.now() - startedAt)
      setResult({ ...data, durationMs })
      notifications.show({ color: 'green', title: t('test.ocr.recognizeDone'), message: `${data.text?.length || 0} chars · ${durationMs} ms` })
    } catch (error) {
      notifications.show({ color: 'red', title: t('test.ocr.recognizeFailed'), message: error.message })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Stack gap={16}>
      <Paper className={styles.dbPanel}>
        <Group className={styles.panelHeader}>
          <Stack gap={2}>
            <Text className={styles.panelTitle}>{t('test.ocr.title')}</Text>
            <Text className={styles.panelSubtitle}>{t('test.ocr.description')}</Text>
          </Stack>
          <Group gap={8}>
            <Button variant="light" leftSection={<IconRefresh size={16} />} loading={loading} onClick={refreshCapabilities}>
              {t('common.refresh')}
            </Button>
            <Button variant="light" loading={loading} onClick={() => changeProviderState('stop')}>
              {t('test.ocr.stop')}
            </Button>
            <Button loading={loading} onClick={() => changeProviderState('start')}>
              {t('test.ocr.start')}
            </Button>
          </Group>
        </Group>

        <SimpleGrid minColWidth="220px" spacing={12}>
          <Select
            label={t('test.ocr.provider')}
            data={OCR_PROVIDER_OPTIONS}
            loading={loading}
            value={provider}
            onChange={(value) => setProvider(value || 'paddleocr')}
          />
          <TextInput
            label={t('test.ocr.defaultProvider')}
            loading={loading}
            value={capabilities?.default_provider || '-'}
            readOnly
          />
          <TextInput
            label={t('test.ocr.platformStatus')}
            loading={loading}
            value={capabilities?.running ? 'running' : 'idle'}
            readOnly
          />
        </SimpleGrid>

        {provider === 'paddleocr' ? (
          <SimpleGrid minColWidth="220px" spacing={12} mt={12}>
            <Select
              label={t('test.ocr.detectionModel')}
              data={PADDLEOCR_DET_MODEL_OPTIONS}
              loading={loading}
              value={textDetectionModel}
              onChange={(value) => setTextDetectionModel(value || 'PP-OCRv5_mobile_det')}
            />
            <Select
              label={t('test.ocr.recognitionModel')}
              data={PADDLEOCR_REC_MODEL_OPTIONS}
              loading={loading}
              value={textRecognitionModel}
              onChange={(value) => setTextRecognitionModel(value || 'PP-OCRv5_mobile_rec')}
            />
            <Select
              label={t('test.ocr.detectionSize')}
              data={PADDLEOCR_DET_SIZE_OPTIONS}
              loading={loading}
              value={textDetLimitSideLen}
              onChange={(value) => setTextDetLimitSideLen(value || '1280')}
            />
          </SimpleGrid>
        ) : null}

        <Paper className={styles.queryResult}>
          <Text className={styles.innerTitle}>{t('test.ocr.capabilities')}</Text>
          <ResultTable
            columns={['provider', 'available', 'running', 'deployment', 'detail']}
            rows={providerRows(capabilities)}
          />
        </Paper>
      </Paper>

      <SimpleGrid minColWidth="340px" spacing={16}>
        <Paper className={styles.dbPanel}>
          <Stack gap={12}>
            <Text className={styles.panelTitle}>{t('test.ocr.input')}</Text>
            <FileInput
              accept="image/png,image/jpeg,image/webp,image/bmp,image/tiff"
              clearable
              label={t('test.ocr.image')}
              loading={loading}
              placeholder={t('test.ocr.imagePlaceholder')}
              value={file}
              onChange={setFile}
            />
            {previewUrl ? (
              <div className={styles.ocrPreviewFrame}>
                <img className={styles.ocrPreviewImage} src={previewUrl} alt={file?.name || 'OCR preview'} />
              </div>
            ) : (
              <Paper className={styles.emptyChat}>
                <Text className={styles.panelSubtitle}>{t('test.ocr.emptyPreview')}</Text>
              </Paper>
            )}
            <Button leftSection={<IconPhotoScan size={17} />} loading={loading} onClick={recognize}>
              {t('test.ocr.recognize')}
            </Button>
          </Stack>
        </Paper>

        <Paper className={styles.dbPanel}>
          <Stack gap={12}>
            <Stack gap={2}>
              <Text className={styles.panelTitle}>{t('test.ocr.output')}</Text>
              <Text className={styles.panelSubtitle}>
                provider: {result?.provider || provider}
                {provider === 'paddleocr' ? ` · ${textDetectionModel.replace('PP-OCRv5_', '')} + ${textRecognitionModel.replace('PP-OCRv5_', '')} · max ${textDetLimitSideLen}px` : ''}
                {typeof result?.durationMs === 'number' ? ` · ${result.durationMs} ms` : ''}
              </Text>
            </Stack>
            <Textarea
              classNames={{ input: styles.ocrOutput }}
              loading={loading}
              value={result?.text || ''}
              minRows={14}
              autosize
              readOnly
              placeholder={t('test.ocr.outputPlaceholder')}
            />
            <Textarea
              classNames={{ input: styles.ocrRawOutput }}
              label={t('test.ocr.rawOutput')}
              loading={loading}
              value={rawResultJson}
              minRows={10}
              autosize
              readOnly
              placeholder={t('test.ocr.rawOutputPlaceholder')}
            />
            {result?.warnings?.length ? (
              <Paper className={styles.innerPanel}>
                <Text className={styles.innerTitle}>{t('test.ocr.warnings')}</Text>
                <Stack gap={4} mt={8}>
                  {result.warnings.map((warning, index) => (
                    <Text className={styles.panelSubtitle} key={`${warning}-${index}`}>{warning}</Text>
                  ))}
                </Stack>
              </Paper>
            ) : null}
          </Stack>
        </Paper>
      </SimpleGrid>
    </Stack>
  )
}

const HARNESS_SKILL_OPTIONS = [
  { value: 'backend-code', label: 'backend-code' },
  { value: 'frontend-code', label: 'frontend-code' },
  { value: 'space-context', label: 'space-context' },
]

const MARKDOWN_PREVIEW = `# Markdown / Code Preview

普通段落支持 **bold text**、\`inline code\` 和 [link](https://example.com)。

- 流式回答可以包含列表
- 大模型经常输出代码块

> 这里是一段引用内容，用来检查 blockquote 样式。

![示例生成图](https://placehold.co/720x360/png?text=Generated+Image)

\`\`\`js
function greet(name) {
  return \`hello \${name}\`
}
\`\`\`
`

const HARNESS_MARKDOWN_FIXTURE = `# Harness Markdown Fixture

这条消息用于检查工作台消息里的 markdown 渲染：**加粗**、*斜体*、\`inline code\`、裸 URL 自动链接，以及普通 [Markdown link](https://example.com/docs)。

## Heading Level 2

### Heading Level 3

#### Heading Level 4

##### Heading Level 5

## Inline 样式

普通文字、**加粗文字**、*斜体文字*、***粗斜体文字***、~~删除线文字~~、\`inline code\`。

## 列表

1. 第一条应该和编号在同一行。
2. 第二条包含多行内容：  
   第一行后面跟一个换行，缩进仍然应该稳定。
3. 第三条包含子列表：
   - 子项 A
   - 子项 B

## 表格

| 类型 | 状态 | 说明 |
| --- | --- | --- |
| reasoning | running | 只在运行中显示跑马灯 |
| webSearch | completed | 完成后保留普通文字 |
| commandExecution | failed | 失败状态显示为普通进度行 |

> 引用块用于检查边框、颜色和段落间距。长文本应该自然换行，不应该撑破工作台消息。

\`\`\`tsx
function MarkdownFixture({ status }) {
  return status === 'running' ? <span>running</span> : <span>done</span>
}
\`\`\`

![Markdown fixture image](https://placehold.co/640x260/png?text=Harness+Markdown)

![Dashboard screenshot fixture](https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=960&auto=format&fit=crop&q=80)
`

const HARNESS_STYLE_FIXTURE_MESSAGES = [
  {
    id: 'fixture-user',
    role: 'user',
    content: '搜一下国内的AI新闻，今天的',
  },
  {
    id: 'fixture-reasoning-started',
    role: 'event',
    content: 'Reasoning started',
    status: 'completed',
    turnId: 'fixture-turn',
    turnMeta: '0ms',
  },
  {
    id: 'fixture-assistant-draft',
    role: 'assistant',
    content: '我会查看今天国内 AI 相关新闻，优先看权威媒体和主流科技媒体的最新发布，再给你按重点汇总。',
    turnId: 'fixture-turn',
    turnMeta: '共 6.2s',
  },
  {
    id: 'fixture-search-completed',
    role: 'event',
    content: 'Web search completed\n- 2026年5月26日 国内 AI 新闻 人工智能\n- site:36kr.com AI 2026年5月26日 中国 人工智能\n- site:stcn.com 人工智能 2026年5月26日',
    status: 'completed',
    turnId: 'fixture-turn',
    turnMeta: '共 6.2s',
  },
  {
    id: 'fixture-assistant-final',
    role: 'assistant',
    content: '今天值得关注的方向主要有三类：\n\n1. 政策和产业侧继续围绕算力、模型应用落地展开。\n2. 企业新闻集中在 AI 办公、智能硬件和行业模型。\n3. 媒体讨论重点仍是降本、开源模型和多模态能力。',
    turnId: 'fixture-turn',
    turnMeta: '共 6.2s',
  },
  {
    id: 'fixture-markdown',
    role: 'assistant',
    content: HARNESS_MARKDOWN_FIXTURE,
    turnId: 'fixture-markdown-turn',
    turnMeta: '共 1.8s',
  },
  {
    id: 'fixture-error',
    role: 'error',
    content: 'Harness stream failed: sample error state',
    turnId: 'fixture-error-turn',
  },
]

function HarnessTab() {
  const location = useLocation()
  const navigate = useNavigate()
  const [message, setMessage] = useState('你好，介绍一下你当前的 workspace 和你能做什么。')
  const token = localStorage.getItem('token') || ''
  const {
    activeSession,
    activeSessionId,
    agentId,
    approvalMode,
    messages,
    refreshSessions,
    resetWorkbench,
    responding,
    selectSession,
    selectSpace,
    sendMessage,
    sessions,
    setAgentId,
    setApprovalMode,
    setMessages,
    setSkillNames,
    skillNames,
    spaceId,
    status,
  } = useHarnessWorkbench({
    token,
    initialAgentId: DEFAULT_HARNESS_AGENT_ID,
    initialApprovalMode: DEFAULT_HARNESS_APPROVAL_MODE,
    initialSpaceId: DEFAULT_HARNESS_SPACE_ID,
    onAuthError: () => {
      localStorage.removeItem('token')
      navigate('/login', { replace: true, state: { from: location } })
    },
  })

  const sessionOptions = useMemo(() => sessions.map((session) => ({
    value: session.id,
    label: `${session.title || session.id.slice(0, 8)} · ${session.updated_at ? new Date(session.updated_at).toLocaleTimeString() : session.id.slice(0, 8)}`,
  })), [sessions])
  const messageGroups = useMemo(() => buildMessageGroups(messages), [messages])
  const fixtureGroups = useMemo(() => buildMessageGroups(HARNESS_STYLE_FIXTURE_MESSAGES), [])
  const runningEventId = useMemo(() => messages.findLast?.((item) => item.role === 'event' && item.status === 'running')?.id
    || [...messages].reverse().find((item) => item.role === 'event' && item.status === 'running')?.id
    || '', [messages])
  const assistantName = `${spaceId || DEFAULT_HARNESS_SPACE_ID} 助手`
  const showTyping = responding && messages[messages.length - 1]?.role === 'user'

  async function handleWorkbench(mode = 'stream') {
    const content = message.trim()
    if (!content || responding) return

    setMessage('')
    await sendMessage(content, { mode })
  }

  const harnessWorkbenchPanel = (
    <Paper className={styles.chatPanel}>
      <Stack className={styles.chatShell} gap={0}>
        <Group className={styles.chatHeader}>
          <Stack gap={2}>
            <Text className={styles.panelTitle}>Harness Workbench</Text>
            <Text className={styles.panelSubtitle}>Normal and streaming modes share the same message/session state.</Text>
          </Stack>
          <Button color="gray" variant="light" size="xs" onClick={() => setMessages([])} disabled={!messages.length || responding}>
            Clear
          </Button>
        </Group>

        <ScrollArea className={styles.chatMessages}>
          <Stack className="min-h-full justify-end px-1 py-1" gap={18}>
            {messages.length ? (
              <>
                {messageGroups.map((group) => (
                  <ChatMessageGroup assistantName={assistantName} group={group} key={group.id} runningEventId={runningEventId} />
                ))}
                {showTyping ? <ChatTypingIndicator assistantName={assistantName} /> : null}
              </>
            ) : (
              <Paper className={styles.emptyChat}>
                <Text className={styles.panelSubtitle}>Start a session, then send a normal or streaming message.</Text>
              </Paper>
            )}
          </Stack>
        </ScrollArea>

        <Stack className={styles.composer} gap={10}>
          <Textarea
            value={message}
            minRows={3}
            maxRows={8}
            autosize
            onChange={(event) => setMessage(event.currentTarget.value)}
            placeholder="Say hi to Harness..."
          />
          <Group className={styles.composerActions}>
            <Button variant="light" leftSection={<IconSend size={16} />} onClick={() => handleWorkbench('plain')} loading={responding}>
              Normal Workbench
            </Button>
            <Button leftSection={<IconSend size={16} />} onClick={() => handleWorkbench('stream')} loading={responding}>
              Stream Workbench
            </Button>
          </Group>
        </Stack>
      </Stack>
    </Paper>
  )

  return (
    <Stack gap={16}>
      {harnessWorkbenchPanel}

      <Paper className={styles.dbPanel}>
        <Group className={styles.panelHeader}>
          <Stack gap={2}>
            <Text className={styles.panelTitle}>Harness Sessions</Text>
            <Text className={styles.panelSubtitle}>This test tab uses the same shared Harness workbench hook as /workbench.</Text>
            <Text className={styles.panelSubtitle}>Runtime Version: {status?.runtime_version || '-'}</Text>
          </Stack>
          <Group gap={8}>
            <Button variant="light" onClick={refreshSessions} loading={responding}>Refresh</Button>
            <Button onClick={resetWorkbench} loading={responding}>New Session</Button>
          </Group>
        </Group>

        <SimpleGrid minColWidth="220px" spacing={12}>
          <TextInput
            label="Space ID"
            loading={responding}
            value={spaceId}
            onChange={(event) => selectSpace(event.currentTarget.value)}
          />
          <TextInput
            label="Agent ID"
            loading={responding}
            value={agentId}
            onChange={(event) => {
              setAgentId(event.currentTarget.value || DEFAULT_HARNESS_AGENT_ID)
              resetWorkbench()
            }}
          />
          <Select
            label="Session"
            data={sessionOptions}
            loading={responding}
            value={activeSessionId}
            onChange={(value) => selectSession(value || '')}
            placeholder="New workbench session will create one"
            clearable
          />
          <Select
            label="Approval"
            data={[{ value: 'deny_all', label: 'deny_all' }, { value: 'auto_review', label: 'auto_review' }]}
            loading={responding}
            value={approvalMode}
            onChange={(value) => setApprovalMode(value || DEFAULT_HARNESS_APPROVAL_MODE)}
          />
          <MultiSelect
            label="Skills"
            data={HARNESS_SKILL_OPTIONS}
            value={skillNames}
            onChange={setSkillNames}
            clearable
            withPillsReorder
          />
        </SimpleGrid>

        {activeSession ? (
          <Paper className={styles.queryResult}>
            <Text className={styles.innerTitle}>Active Session</Text>
            <Text className={styles.panelSubtitle}>{activeSession.id} · thread {activeSession.thread_id || 'not started'}</Text>
          </Paper>
        ) : null}

        <Group className={styles.harnessStatusBar}>
          <Text className={styles.panelSubtitle}>Client: {status?.client_running ? 'running' : 'idle'}</Text>
          <Text className={styles.panelSubtitle}>Sessions: {sessions.length}</Text>
        </Group>
      </Paper>

      <Paper className={styles.dbPanel}>
        <Stack gap={10}>
          <Stack gap={2}>
            <Text className={styles.panelTitle}>Harness Style Fixture</Text>
            <Text className={styles.panelSubtitle}>Static workbench states for UI debugging without sending a request.</Text>
          </Stack>
          <Paper className={styles.chatPanel}>
            <Stack className={styles.chatShell} gap={0}>
              <ScrollArea className={styles.chatMessages}>
                <Stack className="min-h-full justify-end px-1 py-1" gap={18}>
                  {fixtureGroups.map((group) => (
                    <ChatMessageGroup assistantName={`${DEFAULT_HARNESS_SPACE_ID} 助手`} group={group} key={group.id} runningEventId="" />
                  ))}
                  <ChatTypingIndicator assistantName={`${DEFAULT_HARNESS_SPACE_ID} 助手`} />
                </Stack>
              </ScrollArea>
            </Stack>
          </Paper>
        </Stack>
      </Paper>

      <Paper className={styles.dbPanel}>
        <Stack gap={10}>
          <Stack gap={2}>
            <Text className={styles.panelTitle}>Markdown Preview</Text>
            <Text className={styles.panelSubtitle}>Static renderer check for workbench markdown and code output.</Text>
          </Stack>
          <Paper className={styles.chatBubble}>
            <MarkdownContent content={MARKDOWN_PREVIEW} />
          </Paper>
        </Stack>
      </Paper>
    </Stack>
  )
}

export default function TestPage() {
  const { t } = useTranslation()

  return (
    <main className={styles.page}>
      <Stack className={styles.content} gap={24}>
        <Group className="items-start justify-between gap-4">
          <Stack gap={6}>
            <Title className={styles.title}>{t('test.title')}</Title>
            <Text className={styles.subtitle}>{t('test.subtitle')}</Text>
          </Stack>
          <ThemeToggle />
        </Group>

        <Tabs defaultValue="notifications" keepMounted classNames={{ tab: styles.tab, panel: styles.tabPanel }}>
          <Tabs.List>
            <Tabs.Tab value="notifications">{t('test.tabs.notifications')}</Tabs.Tab>
            <Tabs.Tab value="database">{t('test.tabs.database')}</Tabs.Tab>
            <Tabs.Tab value="ocr">{t('test.tabs.ocr')}</Tabs.Tab>
            <Tabs.Tab value="harness">Harness</Tabs.Tab>
          </Tabs.List>

          <Tabs.Panel value="notifications">
            <NotificationsTab />
          </Tabs.Panel>
          <Tabs.Panel value="database">
            <DatabaseTab />
          </Tabs.Panel>
          <Tabs.Panel value="ocr">
            <OCRTab />
          </Tabs.Panel>
          <Tabs.Panel value="harness">
            <HarnessTab />
          </Tabs.Panel>
        </Tabs>
      </Stack>
    </main>
  )
}
