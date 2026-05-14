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

function showLoadingNotification() {
  const id = 'test-loading-notification'

  notifications.show({
    id,
    loading: true,
    title: '正在保存',
    message: '模拟一个会被更新的异步通知。',
    autoClose: false,
    withCloseButton: false,
  })

  window.setTimeout(() => {
    notifications.update({
      id,
      color: 'green',
      icon: <IconCheck size={18} />,
      loading: false,
      title: '保存完成',
      message: 'loading toast 已更新为成功状态。',
      autoClose: 2500,
      withCloseButton: true,
    })
  }, 1400)
}

const notificationCases = [
  {
    label: 'Success',
    description: '绿色成功提示',
    action: () => notifications.show({
      color: 'green',
      icon: <IconCheck size={18} />,
      title: 'Space 已创建',
      message: '新的项目空间已经出现在左侧 Sidebar。',
    }),
  },
  {
    label: 'Error',
    description: '红色错误提示',
    action: () => notifications.show({
      color: 'red',
      icon: <IconX size={18} />,
      title: 'Space 加载失败',
      message: '请稍后重试，或检查后端服务是否可用。',
    }),
  },
  {
    label: 'Warning',
    description: '黄色警告提示',
    action: () => notifications.show({
      color: 'yellow',
      icon: <IconAlertTriangle size={18} />,
      title: '登录即将过期',
      message: '为了继续使用工作区，请尽快刷新会话。',
    }),
  },
  {
    label: 'Info',
    description: '蓝色信息提示',
    action: () => notifications.show({
      color: 'blue',
      icon: <IconInfoCircle size={18} />,
      title: '后台同步中',
      message: '系统正在同步 Space 列表。',
    }),
  },
  {
    label: 'Loading Update',
    description: 'loading 后自动更新',
    action: showLoadingNotification,
  },
  {
    label: 'Persistent',
    description: '需要手动关闭',
    action: () => notifications.show({
      color: 'gray',
      icon: <IconLoader2 size={18} />,
      title: '持久通知',
      message: '这个 toast 不会自动关闭，用来测试手动关闭按钮。',
      autoClose: false,
    }),
  },
  {
    label: 'Long Copy',
    description: '长文案换行测试',
    action: () => notifications.show({
      color: 'grape',
      title: '较长的通知标题用于测试容器宽度和换行',
      message: '这是一段更长的通知内容，用来检查 toast 在复杂文案下是否仍然易读，并且不会遮挡页面上的关键操作。',
    }),
  },
  {
    label: 'Clean All',
    description: '清空当前通知',
    action: () => notifications.clean(),
  },
]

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
  if (!columns.length) {
    return <Text className={styles.emptyState}>No result columns.</Text>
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
              <Table.Td colSpan={columns.length}>No rows.</Table.Td>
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

  const tableOptions = useMemo(() => tables.map((table) => ({ value: table, label: table })), [tables])

  useEffect(() => {
    async function loadTables() {
      try {
        const data = await requestJson('/dev/db/tables')
        setTables(data.tables)
        setSelectedTable((current) => current || data.tables[0] || '')
      } catch (error) {
        notifications.show({ color: 'red', title: '数据库表加载失败', message: error.message })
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
        notifications.show({ color: 'red', title: '表数据加载失败', message: error.message })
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
      notifications.show({ color: 'green', title: 'SQL 执行完成', message: `${data.rows.length} rows returned.` })
    } catch (error) {
      notifications.show({ color: 'red', title: 'SQL 执行失败', message: error.message })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Stack gap={16}>
      <Paper className={styles.dbPanel}>
        <Group className={styles.panelHeader}>
          <Stack gap={2}>
            <Text className={styles.panelTitle}>Tables</Text>
            <Text className={styles.panelSubtitle}>查看 public schema 下的表结构和前 50 行数据。</Text>
          </Stack>
          <Select
            className={styles.tableSelect}
            data={tableOptions}
            value={selectedTable}
            onChange={(value) => setSelectedTable(value || '')}
            searchable
            placeholder="Select table"
          />
        </Group>

        <SimpleGrid cols={{ base: 1, lg: 2 }} spacing={14}>
          <Paper className={styles.innerPanel}>
            <Text className={styles.innerTitle}>Schema</Text>
            <ResultTable
              columns={['name', 'type', 'nullable', 'default']}
              rows={schema?.columns || []}
            />
          </Paper>
          <Paper className={styles.innerPanel}>
            <Text className={styles.innerTitle}>Preview {loading ? '...' : ''}</Text>
            <ResultTable columns={preview.columns} rows={preview.rows} />
          </Paper>
        </SimpleGrid>
      </Paper>

      <Paper className={styles.dbPanel}>
        <Group className={styles.panelHeader}>
          <Stack gap={2}>
            <Text className={styles.panelTitle}>Read-only SQL</Text>
            <Text className={styles.panelSubtitle}>只允许 SELECT、WITH 和 EXPLAIN，最多返回 200 行。</Text>
          </Stack>
          <Button onClick={runSql} loading={loading} leftSection={<IconDatabase size={17} stroke={1.8} />}>
            Run SQL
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
          <Text className={styles.innerTitle}>Query Result</Text>
          <ResultTable columns={queryResult.columns} rows={queryResult.rows} />
        </Paper>
      </Paper>
    </Stack>
  )
}

function NotificationsTab() {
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
                Trigger
              </Button>
            </Stack>
          </Paper>
        ))}
      </SimpleGrid>

      <Group className={styles.footer}>
        <Button component="a" href="/" variant="subtle">Back to App</Button>
        <Button variant="subtle" color="red" onClick={() => notifications.cleanQueue()}>Clear Queue</Button>
      </Group>
    </Stack>
  )
}

export default function TestPage() {
  return (
    <main className={styles.page}>
      <Stack className={styles.content} gap={24}>
        <Stack gap={6}>
          <Title className={styles.title}>Test Console</Title>
          <Text className={styles.subtitle}>用于测试通知效果、查看数据库表结构和执行只读 SQL。</Text>
        </Stack>

        <Tabs defaultValue="notifications" classNames={{ tab: styles.tab, panel: styles.tabPanel }}>
          <Tabs.List>
            <Tabs.Tab value="notifications">Notifications</Tabs.Tab>
            <Tabs.Tab value="database">Database</Tabs.Tab>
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
