import { useEffect, useRef, useState } from 'react'
import { Badge, Box, Button, Group, Paper, Stack, Table, Text, ThemeIcon, Title } from '@mantine/core'
import { IconChevronLeft, IconFileText, IconUpload } from '@tabler/icons-react'
import styles from './Workspace.module.css'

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
    <Box component="section" className={styles.inputWorkspace} aria-label="Add input">
      <Paper component="article" className={styles.inputPage}>
        <Group className={styles.spaceHeader}>
          <Button
            className={styles.backButton}
            variant="subtle"
            leftSection={<IconChevronLeft size={16} stroke={1.8} />}
            onClick={onBack}
          >
            Home
          </Button>
          <Badge variant="light">sources</Badge>
        </Group>

        <Stack className={styles.inputContent} gap={16}>
          <Paper className={styles.inputInterface}>
            <Group className={styles.inputInterfaceHeader}>
              <Group gap={12}>
                <ThemeIcon className={styles.spaceIcon} variant="light">
                  <IconUpload size={28} stroke={1.8} />
                </ThemeIcon>
                <Stack gap={3}>
                  <Title order={2} className={styles.spaceTitle}>Add Input</Title>
                  <Text className={styles.spaceDescription}>
                    上传文件到 workspace/sources。后续这里会扩展文本、链接和外部数据源入口。
                  </Text>
                </Stack>
              </Group>
              <input
                ref={fileInputRef}
                className={styles.hiddenFileInput}
                type="file"
                onChange={handleFileChange}
              />
              <Button className={styles.spacePrimaryAction} leftSection={<IconUpload size={18} stroke={1.8} />} onClick={() => fileInputRef.current?.click()}>
                Upload File
              </Button>
            </Group>
          </Paper>

          <Paper className={styles.inputListPanel}>
            <Group className={styles.inputListHeader}>
              <Stack gap={2}>
                <Title order={3} className={styles.inputListTitle}>Inputs</Title>
                <Text className={styles.inputListSubtitle}>workspace/sources 中的文件列表。</Text>
              </Stack>
              <Button variant="subtle" loading={loading} onClick={loadInputs}>Refresh</Button>
            </Group>

            <Table className={styles.inputTable} striped highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Name</Table.Th>
                  <Table.Th>Path</Table.Th>
                  <Table.Th>Size</Table.Th>
                  <Table.Th>Modified</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {inputs.length ? inputs.map((input) => (
                  <Table.Tr key={input.relative_path}>
                    <Table.Td>
                      <Group gap={8}>
                        <IconFileText size={16} stroke={1.8} />
                        <Text className={styles.inputName}>{input.filename}</Text>
                      </Group>
                    </Table.Td>
                    <Table.Td>{input.relative_path}</Table.Td>
                    <Table.Td>{formatSize(input.size)}</Table.Td>
                    <Table.Td>{formatTime(input.modified_at)}</Table.Td>
                  </Table.Tr>
                )) : (
                  <Table.Tr>
                    <Table.Td colSpan={4}>
                      <Text className={styles.inputEmpty}>{loading ? 'Loading inputs...' : 'No inputs yet.'}</Text>
                    </Table.Td>
                  </Table.Tr>
                )}
              </Table.Tbody>
            </Table>
          </Paper>
        </Stack>
      </Paper>
    </Box>
  )
}
