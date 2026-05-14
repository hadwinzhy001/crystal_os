import { useEffect, useMemo, useState } from 'react'
import {
  Button,
  Group,
  Paper,
  ScrollArea,
  Select,
  SimpleGrid,
  Stack,
  Tabs,
  Table,
  Text,
  Textarea,
  Title,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconAlertTriangle, IconCheck, IconDatabase, IconInfoCircle, IconLoader2, IconX } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { testPageStyles as styles } from './testPageStyles'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8000'

async function requestJson(path, options) {
  const response = await fetch(`${API_BASE}${path}`, options)
  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(data.detail || 'Request failed')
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

  return (
    <ScrollArea className={styles.tableScroll}>
      <Table className={styles.dataTable} striped highlightOnHover withTableBorder withColumnBorders>
        <Table.Thead>
          <Table.Tr>
            {columns.map((column) => <Table.Th key={column}>{column}</Table.Th>)}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.length ? rows.map((row, rowIndex) => (
            <Table.Tr key={rowIndex}>
              {columns.map((column) => (
                <Table.Td key={column}><ValueCell value={row[column]} /></Table.Td>
              ))}
            </Table.Tr>
          )) : (
            <Table.Tr>
              <Table.Td colSpan={columns.length}>{t('common.noRows')}</Table.Td>
            </Table.Tr>
          )}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  )
}

function DatabaseTab() {
  const [tables, setTables] = useState([])
  const [selectedTable, setSelectedTable] = useState('')
  const [schema, setSchema] = useState(null)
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
        const [schemaData, rowsData] = await Promise.all([
          requestJson(`/dev/db/tables/${encodeURIComponent(selectedTable)}/schema`),
          requestJson(`/dev/db/tables/${encodeURIComponent(selectedTable)}/rows?limit=50`),
        ])
        setSchema(schemaData)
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
            value={selectedTable}
            onChange={(value) => setSelectedTable(value || '')}
            searchable
            placeholder={t('test.database.selectTable')}
          />
        </Group>

        <SimpleGrid cols={{ base: 1, lg: 2 }} spacing={14}>
          <Paper className={styles.innerPanel}>
            <Text className={styles.innerTitle}>{t('test.database.schema')}</Text>
            <ResultTable
              columns={['name', 'type', 'nullable', 'default']}
              rows={schema?.columns || []}
            />
          </Paper>
          <Paper className={styles.innerPanel}>
            <Text className={styles.innerTitle}>{t('test.database.preview')} {loading ? '...' : ''}</Text>
            <ResultTable columns={preview.columns} rows={preview.rows} />
          </Paper>
        </SimpleGrid>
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
  const notificationCases = getNotificationCases(t)

  return (
    <Stack gap={24}>
      <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }} spacing={14}>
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
        <Button component="a" href="/" variant="subtle">{t('common.backToApp')}</Button>
        <Button variant="subtle" color="red" onClick={() => notifications.cleanQueue()}>{t('common.clearQueue')}</Button>
      </Group>
    </Stack>
  )
}

export default function TestPage() {
  const { t } = useTranslation()

  return (
    <main className={styles.page}>
      <Stack className={styles.content} gap={24}>
        <Stack gap={6}>
          <Title className={styles.title}>{t('test.title')}</Title>
          <Text className={styles.subtitle}>{t('test.subtitle')}</Text>
        </Stack>

        <Tabs defaultValue="notifications" classNames={{ tab: styles.tab, panel: styles.tabPanel }}>
          <Tabs.List>
            <Tabs.Tab value="notifications">{t('test.tabs.notifications')}</Tabs.Tab>
            <Tabs.Tab value="database">{t('test.tabs.database')}</Tabs.Tab>
          </Tabs.List>

          <Tabs.Panel value="notifications">
            <NotificationsTab />
          </Tabs.Panel>
          <Tabs.Panel value="database">
            <DatabaseTab />
          </Tabs.Panel>
        </Tabs>
      </Stack>
    </main>
  )
}
