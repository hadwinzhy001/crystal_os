import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ActionIcon,
  Box,
  Button,
  Checkbox,
  Group,
  Modal,
  Select,
  Stack,
  Table,
  Tabs,
  Text,
  TextInput,
  Textarea,
  Tooltip,
} from '@mantine/core'
import {
  IconChevronDown,
  IconDots,
  IconDownload,
  IconTrash,
  IconFile,
  IconFileDescription,
  IconFileText,
  IconLink,
  IconMicrophone,
  IconPdf,
  IconPresentation,
  IconRefresh,
  IconSearch,
  IconX,
  IconUpload,
} from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import ConfirmDeleteModal from '../../shared/ui/ConfirmDeleteModal'
import { createSpaceSelectOptions } from '../../entities/space/spaceSelectOptions'
import {
  AppDataTable,
  AppDataTableActions,
  AppDataTableCell,
  AppDataTableHeaderCell,
  AppDataTableHeaderRow,
  AppDataTablePagination,
  AppDataTableRow,
  AppDataTableShell,
} from '../../shared/ui/AppDataTable'
import { dashboardText } from '../../shared/ui/uiTokens'
import { workspaceStyles as styles } from './workspaceStyles'

const PAGE_SIZE_OPTIONS = ['15', '20', '30']
const INPUT_MODES = ['file', 'url', 'text']
const SUPPORTED_FILE_TYPES = [
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.mp3',
  '.wav',
]

function makeTimestampedFilename(prefix, extension) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
  return `${prefix}-${timestamp}.${extension}`
}

function fileKey(file, index) {
  return `${file.name}-${file.size}-${file.lastModified}-${index}`
}

function isImageFile(file) {
  return file.type.startsWith('image/')
}

function filePreviewIcon(file) {
  const filename = file.name.toLowerCase()
  const iconProps = { size: 20, stroke: 1.8 }

  if (filename.endsWith('.pdf')) return <IconPdf {...iconProps} />
  if (['.ppt', '.pptx', '.pps', '.ppsx', '.pot', '.potx'].some((suffix) => filename.endsWith(suffix))) return <IconPresentation {...iconProps} />
  if (['.doc', '.docx', '.txt', '.md'].some((suffix) => filename.endsWith(suffix))) return <IconFileText {...iconProps} />
  if (['.mp3', '.wav', '.m4a'].some((suffix) => filename.endsWith(suffix))) return <IconMicrophone {...iconProps} />
  return <IconFile {...iconProps} />
}

function filePreviewIconClass(file) {
  const filename = file.name.toLowerCase()

  if (filename.endsWith('.pdf')) return 'bg-[#fff1f1] text-[#f04444]'
  if (['.ppt', '.pptx', '.pps', '.ppsx', '.pot', '.potx'].some((suffix) => filename.endsWith(suffix))) return 'bg-[#fff4e8] text-[#f97316]'
  if (['.doc', '.docx', '.txt', '.md'].some((suffix) => filename.endsWith(suffix))) return 'bg-[#eef4ff] text-[#2563eb]'
  if (['.mp3', '.wav', '.m4a'].some((suffix) => filename.endsWith(suffix))) return 'bg-[#f1edff] text-[#7c5cff]'
  return 'bg-[#eef4ff] text-[#60708c]'
}

function formatSize(size) {
  if (!size && size !== 0) return '-'
  if (size < 1024 * 1024) {
    const sizeInK = size / 1024
    if (size > 0 && sizeInK < 0.1) return '0.1 K'
    return `${sizeInK.toFixed(1)} K`
  }
  if (size < 1024 * 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} M`
  return `${(size / 1024 / 1024 / 1024).toFixed(1)} G`
}

function formatTime(timestamp) {
  if (!timestamp) return '-'
  const date = typeof timestamp === 'string' ? new Date(timestamp) : new Date(timestamp * 1000)
  if (Number.isNaN(date.getTime())) return String(timestamp)

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  const seconds = String(date.getSeconds()).padStart(2, '0')
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`
}

function sourceUploadedAtValue(source) {
  const rawValue = source.uploaded_at || source.modified_at || 0
  if (typeof rawValue === 'number') return rawValue
  const parsedValue = Date.parse(rawValue.replace(' ', 'T'))
  return Number.isNaN(parsedValue) ? 0 : parsedValue
}

function getSourceType(source) {
  if (source.type) return source.type
  const filename = source.filename.toLowerCase()
  if (filename.startsWith('http')) return 'link'
  if (['.pot', '.potm', '.potx', '.pps', '.ppsm', '.ppsx', '.ppt', '.pptm', '.pptx'].some((suffix) => filename.endsWith(suffix))) return 'presentation'
  if (filename.endsWith('.pdf')) return 'pdf'
  if (filename.endsWith('.m4a') || filename.endsWith('.mp3') || filename.endsWith('.wav')) return 'audio'
  if (filename.endsWith('.md')) return 'markdown'
  if (filename.endsWith('.txt')) return 'text'
  return 'file'
}

function sourceStatusColor(status) {
  if (status === 'uploading') return 'text-[#ff8b3d]'
  if (status === 'crawling') return 'text-[#7c5cff]'
  if (status === 'processing') return 'text-[#1476ff]'
  return 'text-[#18b66a]'
}

function sourceStatusDot(status) {
  if (status === 'uploading') return 'bg-[#ff8b3d]'
  if (status === 'crawling') return 'bg-[#7c5cff]'
  if (status === 'processing') return 'bg-[#1476ff]'
  return 'bg-[#18b66a]'
}

function SourceIcon({ source }) {
  const type = getSourceType(source)
  const iconProps = { size: 16, stroke: 1.9 }

  if (type === 'presentation') return <Box className="grid h-5 w-5 place-items-center rounded-[5px] bg-[#ff7a1a] text-white"><IconPresentation {...iconProps} /></Box>
  if (type === 'pdf') return <Box className="grid h-5 w-5 place-items-center rounded-[5px] bg-[#f04444] text-white"><IconPdf {...iconProps} /></Box>
  if (type === 'audio') return <Box className="grid h-5 w-5 place-items-center rounded-full bg-[#7c5cff] text-white"><IconMicrophone {...iconProps} /></Box>
  if (type === 'link') return <Box className="grid h-5 w-5 place-items-center rounded-full bg-transparent text-[#596a8d]"><IconLink {...iconProps} /></Box>
  if (type === 'markdown') return <Box className="grid h-5 w-5 place-items-center rounded-[5px] bg-[#111827] text-white"><IconFileDescription {...iconProps} /></Box>
  if (type === 'text') return <Box className="grid h-5 w-5 place-items-center rounded-[5px] border border-[#c8d3e6] bg-white text-[#596a8d]"><IconFileText {...iconProps} /></Box>
  return <Box className="grid h-5 w-5 place-items-center rounded-[5px] border border-[#c8d3e6] bg-white text-[#596a8d]"><IconFile {...iconProps} /></Box>
}

function normalizeSource(source, index, spaceNameById = {}) {
  const uploadedAt = source.uploaded_at || formatTime(source.modified_at)
  const spaceId = source.space_id || source.biz_id
  const targetSpace = source.space || (spaceId ? spaceNameById[spaceId] || spaceId : '默认 Space')
  return {
    id: source.id || source.relative_path || `source-${index}`,
    filename: source.filename,
    category: source.category || '未分类',
    space: targetSpace,
    status: source.status || 'completed',
    uploaded_at: formatTime(uploadedAt),
    uploaded_at_value: sourceUploadedAtValue(source),
    size: source.size,
    relative_path: source.relative_path,
    space_id: spaceId,
    biz_id: spaceId,
    type: source.type,
  }
}

function AddInputModal({ onClose, onSubmitFile, opened, spaces }) {
  const fileInputRef = useRef(null)
  const [activeMode, setActiveMode] = useState('file')
  const [analysisRequirement, setAnalysisRequirement] = useState('')
  const [selectedFiles, setSelectedFiles] = useState([])
  const [filePreviews, setFilePreviews] = useState([])
  const [selectedSpace, setSelectedSpace] = useState('auto')
  const [submitting, setSubmitting] = useState(false)
  const [urlValue, setUrlValue] = useState('')
  const [textValue, setTextValue] = useState('')
  const { t } = useTranslation()
  const spaceOptions = useMemo(() => (
    createSpaceSelectOptions(spaces, [{ value: 'auto', label: t('sources.addModal.autoSpace') }])
  ), [spaces, t])

  useEffect(() => {
    if (!opened) {
      setActiveMode('file')
      setAnalysisRequirement('')
      setSelectedFiles([])
      setSelectedSpace('auto')
      setSubmitting(false)
      setUrlValue('')
      setTextValue('')
    }
  }, [opened])

  useEffect(() => {
    const previews = selectedFiles.map((file, index) => ({
      file,
      key: fileKey(file, index),
      previewUrl: isImageFile(file) ? URL.createObjectURL(file) : '',
    }))
    setFilePreviews(previews)

    return () => {
      previews.forEach((preview) => {
        if (preview.previewUrl) URL.revokeObjectURL(preview.previewUrl)
      })
    }
  }, [selectedFiles])

  function handleFileSelect(files) {
    const nextFiles = Array.from(files || [])
    if (nextFiles.length) setSelectedFiles((current) => [...current, ...nextFiles])
  }

  function handleFileInputChange(event) {
    handleFileSelect(event.currentTarget.files)
    event.currentTarget.value = ''
  }

  function removeSelectedFile(index) {
    setSelectedFiles((current) => current.filter((_, currentIndex) => currentIndex !== index))
  }

  async function handleStartAdd() {
    if (activeMode === 'file' && selectedFiles.length === 0) return
    if (activeMode === 'url' && !urlValue.trim()) return
    if (activeMode === 'text' && !textValue.trim()) return

    setSubmitting(true)
    try {
      if (activeMode === 'file') {
        for (const file of selectedFiles) {
          await onSubmitFile(file, {
            analysisRequirement,
            spaceId: selectedSpace === 'auto' ? '' : selectedSpace,
          })
        }
      }

      if (activeMode === 'url') {
        const urlFile = new File([urlValue.trim()], makeTimestampedFilename('url-link', 'txt'), { type: 'text/plain' })
        await onSubmitFile(urlFile, {
          analysisRequirement,
          spaceId: selectedSpace === 'auto' ? '' : selectedSpace,
        })
      }

      if (activeMode === 'text') {
        const markdownFile = new File([textValue], makeTimestampedFilename('markdown-input', 'md'), { type: 'text/markdown' })
        await onSubmitFile(markdownFile, {
          analysisRequirement,
          spaceId: selectedSpace === 'auto' ? '' : selectedSpace,
        })
      }

      onClose()
    } finally {
      setSubmitting(false)
    }
  }

  const modeContent = {
    file: (
      <Stack className="h-full" gap={12}>
        <Box
          className="flex h-full flex-col rounded-[8px] border border-dashed border-[#9ec2ff] bg-[#fbfdff] px-6 pb-5 pt-6 text-center"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault()
            handleFileSelect(event.dataTransfer.files)
          }}
        >
          <input ref={fileInputRef} className="hidden" type="file" multiple onChange={handleFileInputChange} />
          <Box className="min-h-0 flex-1">
            {filePreviews.length ? (
              <Box className="ui-scrollbar mx-auto grid max-h-[118px] max-w-[640px] grid-cols-[repeat(auto-fit,minmax(168px,1fr))] gap-2 overflow-y-auto text-left">
                {filePreviews.map((preview, index) => (
                  <Box key={preview.key} className="relative grid min-w-0 grid-cols-[42px_minmax(0,1fr)] items-center gap-2 rounded-[8px] border border-[#dbe4f2] bg-white p-2 shadow-[0_6px_14px_rgba(30,44,80,0.04)]">
                    <Box className={`grid h-[42px] w-[42px] place-items-center overflow-hidden rounded-[7px] ${preview.previewUrl ? 'bg-[#f8fafc]' : filePreviewIconClass(preview.file)}`}>
                      {preview.previewUrl ? (
                        <img alt={preview.file.name} className="h-full w-full object-contain" src={preview.previewUrl} />
                      ) : (
                        filePreviewIcon(preview.file)
                      )}
                    </Box>
                    <Box className="min-w-0 pr-6">
                      <Text className="truncate text-[13px] font-normal text-[#26344d]">{preview.file.name}</Text>
                      <Text className="mt-0.5 text-[12px] font-normal text-[#8a98b3]">{formatSize(preview.file.size)}</Text>
                    </Box>
                    <ActionIcon
                      aria-label={t('common.delete')}
                      className="absolute right-1.5 top-1.5 h-5 w-5 rounded-full text-[#d94848]"
                      variant="subtle"
                      onClick={() => removeSelectedFile(index)}
                    >
                      <IconX size={13} stroke={2} />
                    </ActionIcon>
                  </Box>
                ))}
              </Box>
            ) : (
              <Text className="pt-2 text-[15px] font-normal text-[#34435c]">{t('sources.addModal.dropHint')}</Text>
            )}
          </Box>
          <Box className="mt-3 flex flex-col items-center">
            <Button
              className="rounded-[8px] bg-[#1167ff] px-6 text-[15px] font-normal text-white shadow-[0_10px_20px_rgba(17,103,255,0.18)]"
              onClick={() => fileInputRef.current?.click()}
            >
              {t('sources.addModal.chooseFile')}
            </Button>
            <Text className="mt-3 text-[12px] font-normal text-[#8a98b3]">
              {t('sources.addModal.supportedTypes')}: {SUPPORTED_FILE_TYPES.join(', ')}
            </Text>
          </Box>
        </Box>
      </Stack>
    ),
    url: (
      <Box className="h-full">
        <Textarea
          className="h-full"
          classNames={{
            input: 'h-full rounded-[8px] border border-[#dbe4f2] text-[14px]',
            wrapper: 'h-full',
          }}
          placeholder={t('sources.addModal.urlPlaceholder')}
          value={urlValue}
          onChange={(event) => setUrlValue(event.currentTarget.value)}
        />
      </Box>
    ),
    text: (
      <Textarea
        className="h-full"
        classNames={{
          input: 'h-full rounded-[8px] border border-[#dbe4f2] text-[14px]',
          wrapper: 'h-full',
        }}
        placeholder={t('sources.addModal.textPlaceholder')}
        value={textValue}
        onChange={(event) => setTextValue(event.currentTarget.value)}
      />
    ),
  }

  return (
    <Modal
      centered
      opened={opened}
      onClose={onClose}
      size={760}
      title={
        <Box>
          <Text className="text-[21px] font-semibold leading-tight text-[#1f2d44]">{t('sources.addModal.title')}</Text>
          <Text className="mt-2 text-[14px] font-normal text-[#60708c]">{t('sources.addModal.subtitle')}</Text>
        </Box>
      }
      classNames={{
        body: 'px-6 pb-6 pt-0',
        content: 'rounded-[12px]',
        header: 'items-start px-6 pb-4 pt-6',
        title: 'w-full',
      }}
    >
      <Stack gap={16}>
        <Tabs
          value={activeMode}
          onChange={(value) => setActiveMode(value || 'file')}
          classNames={{
            list: 'grid grid-cols-3 rounded-[8px] bg-white before:hidden max-[640px]:grid-cols-1',
            tab: 'relative -ml-px min-h-[86px] rounded-none border border-[#e2e8f3] bg-white px-4 text-left text-[#34435c] transition first:ml-0 first:rounded-l-[8px] last:rounded-r-[8px] hover:bg-[#f8fbff] data-[active=true]:z-10 data-[active=true]:border-[#2f73ff] data-[active=true]:bg-[#f6f9ff] data-[active=true]:text-[#1167ff] max-[640px]:-mt-px max-[640px]:ml-0 max-[640px]:first:mt-0 max-[640px]:first:rounded-l-[8px] max-[640px]:first:rounded-r-[8px] max-[640px]:last:rounded-l-[8px]',
            tabLabel: 'w-full',
          }}
        >
          <Tabs.List>
            {INPUT_MODES.map((mode) => {
              const active = activeMode === mode
              const icons = {
                file: <IconUpload size={26} stroke={1.8} />,
                url: <IconLink size={26} stroke={1.8} />,
                text: <IconFileText size={26} stroke={1.8} />,
              }

              return (
                <Tabs.Tab key={mode} value={mode}>
                  <Group gap={14} wrap="nowrap">
                    <Box className={active ? 'text-[#1167ff]' : 'text-[#60708c]'}>{icons[mode]}</Box>
                    <Box className="min-w-0">
                      <Text className={`truncate text-[16px] font-normal ${active ? 'text-[#1167ff]' : 'text-[#34435c]'}`}>{t(`sources.addModal.modes.${mode}.title`)}</Text>
                      <Text className="mt-1 truncate text-[13px] font-normal text-[#7b89a3]">{t(`sources.addModal.modes.${mode}.subtitle`)}</Text>
                    </Box>
                  </Group>
                </Tabs.Tab>
              )
            })}
          </Tabs.List>
        </Tabs>

        <Box className={activeMode === 'file' && filePreviews.length ? 'h-[260px]' : 'h-[216px]'}>
          {modeContent[activeMode]}
        </Box>

        <Stack gap={8}>
          <Text className="text-[15px] font-normal text-[#1f2d44]">{t('sources.addModal.spaceLabel')}</Text>
          <Group className="gap-3" wrap="nowrap">
            <Select
              className="w-1/2 min-w-[240px] max-[640px]:w-full"
              classNames={{ input: 'h-12 rounded-[8px] border border-[#dbe4f2] bg-white text-[15px] text-[#26344d]' }}
              data={spaceOptions}
              nothingFoundMessage={t('common.noResults')}
              rightSection={<IconChevronDown size={17} stroke={1.9} />}
              searchable
              value={selectedSpace}
              onChange={(value) => setSelectedSpace(value || 'auto')}
            />
          </Group>
        </Stack>

        <Stack gap={8}>
          <Text className="text-[15px] font-normal text-[#1f2d44]">{t('sources.addModal.requirementLabel')}</Text>
          <Textarea
            autosize
            minRows={4}
            maxLength={200}
            classNames={{ input: 'rounded-[8px] border border-[#dbe4f2] pr-14 text-[14px] text-[#26344d] placeholder:text-[#9aa6bb]' }}
            placeholder={t('sources.addModal.requirementPlaceholder')}
            value={analysisRequirement}
            onChange={(event) => setAnalysisRequirement(event.currentTarget.value)}
          />
          <Text className="-mt-8 mr-3 self-end text-[13px] font-normal text-[#8a98b3]">{analysisRequirement.length} / 200</Text>
        </Stack>

        <Group className="justify-end gap-4">
          <Button
            className="h-12 rounded-[8px] bg-[#1167ff] px-8 text-[15px] font-normal text-white shadow-[0_10px_20px_rgba(17,103,255,0.2)]"
            disabled={(activeMode === 'file' && selectedFiles.length === 0) || (activeMode === 'url' && !urlValue.trim()) || (activeMode === 'text' && !textValue.trim())}
            loading={submitting}
            onClick={handleStartAdd}
          >
            {t('sources.addModal.startAdd')}
          </Button>
          <Button className="h-12 rounded-[8px] border border-[#dbe4f2] bg-white px-8 text-[15px] font-normal text-[#34435c]" variant="default" onClick={onClose}>
            {t('common.cancel')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}

export default function SourcesView({ onDeleteSource, onDeleteSources, onDownloadSource, onDownloadSources, onListSources, onUploadSource, spaces = [] }) {
  const [sources, setSources] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedIds, setSelectedIds] = useState([])
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [spaceFilter, setSpaceFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState('15')
  const [deleteRequest, setDeleteRequest] = useState(null)
  const [addInputOpened, setAddInputOpened] = useState(false)
  const { t } = useTranslation()

  async function loadSources() {
    setLoading(true)
    try {
      const nextSources = await onListSources()
      setSources(nextSources)
    } catch {
      // 鉴权和通知由父组件统一处理，这里兜底避免未捕获 Promise 报错。
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSources()
  }, [])

  async function handleUploadFile(file, options = {}) {
    try {
      await onUploadSource(file, options)
      await loadSources()
    } catch {
      // 上传流程的错误通知由父组件统一处理。
    }
  }

  const rows = useMemo(() => {
    const spaceNameById = Object.fromEntries(spaces.map((space) => [space.id, space.name]))
    const sourceRows = sources
    return sourceRows
      .map((source, index) => normalizeSource(source, index, spaceNameById))
      .sort((firstSource, secondSource) => secondSource.uploaded_at_value - firstSource.uploaded_at_value)
  }, [sources, spaces])

  const categories = useMemo(() => Array.from(new Set(rows.map((source) => source.category))), [rows])
  const filteredRows = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    return rows.filter((source) => {
      const matchesQuery = !normalizedQuery || [source.filename, source.category, source.space].some((value) => value.toLowerCase().includes(normalizedQuery))
      const matchesStatus = statusFilter === 'all' || source.status === statusFilter
      const matchesCategory = categoryFilter === 'all' || source.category === categoryFilter
      const matchesSpace = spaceFilter === 'all' || source.space_id === spaceFilter || source.biz_id === spaceFilter || source.space === spaceFilter
      return matchesQuery && matchesStatus && matchesCategory && matchesSpace
    })
  }, [categoryFilter, query, rows, spaceFilter, statusFilter])

  const pageSizeValue = Number(pageSize)
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSizeValue))
  const boundedPage = Math.min(page, totalPages)
  const visibleRows = filteredRows.slice((boundedPage - 1) * pageSizeValue, boundedPage * pageSizeValue)
  const visibleIds = visibleRows.map((source) => source.id)
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id))

  function toggleSource(id) {
    setSelectedIds((current) => (
      current.includes(id) ? current.filter((sourceId) => sourceId !== id) : [...current, id]
    ))
  }

  function toggleVisibleSources() {
    setSelectedIds((current) => {
      if (allVisibleSelected) return current.filter((id) => !visibleIds.includes(id))
      return Array.from(new Set([...current, ...visibleIds]))
    })
  }

  function requestDeleteSource(source) {
    setDeleteRequest({
      ids: [source.id],
      message: t('sources.deleteConfirmSingle', { name: source.filename }),
      title: t('sources.deleteConfirmTitle'),
    })
  }

  function requestDeleteSelectedSources() {
    setDeleteRequest({
      ids: selectedIds,
      message: t('sources.deleteConfirmBatch', { count: selectedIds.length }),
      title: t('sources.deleteConfirmTitle'),
    })
  }

  async function confirmDeleteSources() {
    const ids = deleteRequest?.ids || []
    const targets = rows.filter((source) => ids.includes(source.id))
    try {
      if (targets.length === 1 && onDeleteSource) {
        await onDeleteSource(targets[0])
      } else if (targets.length > 1 && onDeleteSources) {
        await onDeleteSources(targets)
      }
      setSelectedIds((current) => current.filter((id) => !ids.includes(id)))
      await loadSources()
    } finally {
      setDeleteRequest(null)
    }
  }

  async function handleDownloadSingle(source) {
    if (!onDownloadSource) return
    await onDownloadSource(source)
  }

  async function handleDownloadSelected() {
    if (!onDownloadSources || selectedIds.length === 0) return
    const selectedSources = rows.filter((source) => selectedIds.includes(source.id))
    await onDownloadSources(selectedSources)
  }

  const spaceSelectOptions = createSpaceSelectOptions(spaces, [{ value: 'all', label: t('sources.filters.allSpaces') }])
  const selectData = {
    status: [
      { value: 'all', label: t('sources.filters.allStatus') },
      { value: 'completed', label: t('sources.status.completed') },
      { value: 'processing', label: t('sources.status.processing') },
      { value: 'uploading', label: t('sources.status.uploading') },
      { value: 'crawling', label: t('sources.status.crawling') },
    ],
    category: [{ value: 'all', label: t('sources.filters.allCategories') }, ...categories.map((category) => ({ value: category, label: category }))],
    space: spaceSelectOptions,
  }

  return (
    <Box component="section" className={`flex h-full min-h-0 min-w-0 overflow-hidden ${styles.pageFrame}`} aria-label={t('sources.aria')}>
      <ConfirmDeleteModal
        opened={Boolean(deleteRequest)}
        title={deleteRequest?.title}
        message={deleteRequest?.message}
        onClose={() => setDeleteRequest(null)}
        onConfirm={confirmDeleteSources}
      />
      <AddInputModal
        opened={addInputOpened}
        spaces={spaceSelectOptions.slice(1)}
        onClose={() => setAddInputOpened(false)}
        onSubmitFile={handleUploadFile}
      />
      <Box className="grid h-full min-h-0 min-w-0 w-full grid-rows-[auto_auto_minmax(0,1fr)_auto] gap-1.5 py-3">
        <Group className="items-center" wrap="wrap">
          <Button
            className="rounded-[7px] bg-[#1167ff] px-5 py-2 text-[13px] font-normal text-white shadow-[0_10px_20px_rgba(17,103,255,0.2)]"
            leftSection={<IconUpload size={17} stroke={2} />}
            onClick={() => setAddInputOpened(true)}
          >
            {t('sources.addInput')}
          </Button>
        </Group>

        <Group className="mt-3 min-h-[42px] items-center gap-3 max-[980px]:items-stretch" wrap="wrap">
          {selectedIds.length > 0 ? (
            <>
              <Checkbox size="xs" checked readOnly />
              <Text className="text-[13px] font-normal text-dashboard-text">{t('sources.selection.selected', { count: selectedIds.length })}</Text>
              <Button
                className="rounded-[7px] border border-[#bcd4ff] bg-white/80 px-3 py-1.5 text-[13px] font-normal text-[#1476ff]"
                leftSection={<IconDownload size={15} stroke={1.9} />}
                variant="subtle"
                onClick={handleDownloadSelected}
              >
                {t('sources.actions.download')}
              </Button>
              <Button
                className="rounded-[7px] border border-[#ffd1d1] bg-white/80 px-3 py-1.5 text-[13px] font-normal text-[#d94848]"
                leftSection={<IconTrash size={15} stroke={1.9} />}
                variant="subtle"
                onClick={requestDeleteSelectedSources}
              >
                {t('sources.actions.delete')}
              </Button>
              <Button
                className="rounded-[7px] border border-[#d7e2f2] bg-white/80 px-3 py-1.5 text-[13px] font-normal text-[#1476ff]"
                leftSection={<IconX size={15} stroke={1.9} />}
                variant="subtle"
                onClick={() => setSelectedIds([])}
              >
                {t('sources.selection.clear')}
              </Button>
            </>
          ) : (
            <>
            <TextInput
              className="w-[420px] max-w-full max-[640px]:w-full"
              classNames={{
                input: 'rounded-[7px] border border-[#e1e8f4] bg-white/90 py-2 text-[13px] font-normal text-dashboard-text shadow-[0_8px_20px_rgba(30,44,80,0.04)] placeholder:text-[#8a98b3]',
              }}
              leftSection={<IconSearch size={17} stroke={2} />}
              placeholder={t('sources.searchPlaceholder')}
              value={query}
              onChange={(event) => {
                setQuery(event.currentTarget.value)
                setPage(1)
              }}
            />
            <Select className="w-[150px] max-[640px]:w-full" classNames={{ input: 'rounded-[7px] border border-[#e1e8f4] bg-white/90 py-2 text-[13px] font-normal text-dashboard-text' }} data={selectData.status} value={statusFilter} onChange={(value) => { setStatusFilter(value || 'all'); setPage(1) }} />
            <Select className="w-[150px] max-[640px]:w-full" classNames={{ input: 'rounded-[7px] border border-[#e1e8f4] bg-white/90 py-2 text-[13px] font-normal text-dashboard-text' }} data={selectData.category} value={categoryFilter} onChange={(value) => { setCategoryFilter(value || 'all'); setPage(1) }} />
            <Select className="w-[150px] max-[640px]:w-full" classNames={{ input: 'rounded-[7px] border border-[#e1e8f4] bg-white/90 py-2 text-[13px] font-normal text-dashboard-text' }} data={selectData.space} nothingFoundMessage={t('common.noResults')} searchable value={spaceFilter} onChange={(value) => { setSpaceFilter(value || 'all'); setPage(1) }} />
            <Tooltip label={t('common.refresh')}>
              <ActionIcon className="h-10 w-10 rounded-[7px] border border-[#e1e8f4] bg-white/90 text-[#42526e] shadow-[0_8px_20px_rgba(30,44,80,0.04)]" variant="subtle" loading={loading} onClick={loadSources}>
                <IconRefresh size={17} stroke={2} />
              </ActionIcon>
            </Tooltip>
            </>
          )}
        </Group>

        <AppDataTableShell className="max-h-full min-h-0 min-w-0 max-w-full self-start overflow-x-hidden overflow-y-auto">
          <AppDataTable className="!min-w-0 table-fixed">
            <Table.Thead>
              <AppDataTableHeaderRow>
                <AppDataTableHeaderCell className="w-[52px] px-4 whitespace-nowrap">
                  <Checkbox size="xs" checked={allVisibleSelected} onChange={toggleVisibleSources} aria-label={t('sources.selectAll')} />
                </AppDataTableHeaderCell>
                <AppDataTableHeaderCell className="w-[33%]">{t('sources.table.name')}</AppDataTableHeaderCell>
                <AppDataTableHeaderCell className="w-[12%] whitespace-nowrap">{t('sources.table.category')}</AppDataTableHeaderCell>
                <AppDataTableHeaderCell className="w-[14%] whitespace-nowrap">{t('sources.table.space')}</AppDataTableHeaderCell>
                <AppDataTableHeaderCell className="w-[10%] whitespace-nowrap">{t('sources.table.status')}</AppDataTableHeaderCell>
                <AppDataTableHeaderCell className="w-[13%] whitespace-nowrap">{t('sources.table.uploaded')}</AppDataTableHeaderCell>
                <AppDataTableHeaderCell className="w-[9%] whitespace-nowrap">{t('sources.table.size')}</AppDataTableHeaderCell>
                <AppDataTableHeaderCell className="w-[9%] whitespace-nowrap px-2">{t('sources.table.actions')}</AppDataTableHeaderCell>
              </AppDataTableHeaderRow>
            </Table.Thead>
            <Table.Tbody>
              {visibleRows.length ? visibleRows.map((source) => {
                const selected = selectedIds.includes(source.id)
                const rowActions = [
                  {
                    icon: <IconDownload size={15} stroke={1.9} />,
                    key: 'download',
                    label: t('sources.actions.download'),
                    menuIcon: <IconDownload size={14} />,
                    onClick: () => handleDownloadSingle(source),
                  },
                  {
                    className: 'text-[#d94848]',
                    color: 'red',
                    icon: <IconTrash size={15} stroke={1.9} />,
                    key: 'delete',
                    label: t('sources.actions.delete'),
                    menuIcon: <IconTrash size={14} />,
                    onClick: () => requestDeleteSource(source),
                  },
                ]

                return (
                  <AppDataTableRow key={source.id} selected={selected}>
                    <AppDataTableCell className="px-4">
                      <Checkbox size="xs" checked={selected} onChange={() => toggleSource(source.id)} aria-label={source.filename} />
                    </AppDataTableCell>
                    <AppDataTableCell className="min-w-0">
                      <Group className="min-w-0" gap={9} wrap="nowrap">
                        <SourceIcon source={source} />
                        {getSourceType(source) === 'link' ? (
                          <Tooltip label={source.filename} openDelay={250} multiline>
                            <Text className="min-w-0 truncate text-[13px] font-normal text-[#26344d]">{source.filename}</Text>
                          </Tooltip>
                        ) : (
                          <Text className="min-w-0 truncate text-[13px] font-normal text-[#26344d]">{source.filename}</Text>
                        )}
                      </Group>
                    </AppDataTableCell>
                    <AppDataTableCell className="text-[#52617a]" nowrap>{source.category}</AppDataTableCell>
                    <AppDataTableCell className="text-[#34435c]" nowrap>{source.space}</AppDataTableCell>
                    <AppDataTableCell>
                      <Group gap={7} wrap="nowrap">
                        <Box className={`h-1.5 w-1.5 rounded-full ${sourceStatusDot(source.status)}`} />
                        <Text className={`text-[12px] font-normal ${sourceStatusColor(source.status)}`}>
                          {t(`sources.status.${source.status}`)}
                        </Text>
                      </Group>
                    </AppDataTableCell>
                    <AppDataTableCell className="text-[#52617a]" nowrap>{source.uploaded_at}</AppDataTableCell>
                    <AppDataTableCell className="text-[#34435c]" nowrap>{formatSize(source.size)}</AppDataTableCell>
                    <AppDataTableCell>
                      <AppDataTableActions
                        actions={rowActions}
                        inlineActions={[]}
                        menuLabel={t('sources.actions.more')}
                        menuTrigger={<IconDots size={17} stroke={2} />}
                      />
                    </AppDataTableCell>
                  </AppDataTableRow>
                )
              }) : (
                <Table.Tr>
                  <AppDataTableCell align="center" className="py-10" colSpan={8}>
                    <Text className={dashboardText.sectionDescription}>{loading ? t('sources.loading') : t('sources.empty')}</Text>
                  </AppDataTableCell>
                </Table.Tr>
              )}
            </Table.Tbody>
          </AppDataTable>
        </AppDataTableShell>

        <AppDataTablePagination
          label={t('sources.pageSizeLabel')}
          page={boundedPage}
          pageSize={pageSize}
          pageSizeData={PAGE_SIZE_OPTIONS.map((option) => ({ value: option, label: t('sources.pageSize', { count: option }) }))}
          totalPages={totalPages}
          totalText={<Text className="text-[13px] font-normal text-[#60708c]">{t('sources.total', { count: filteredRows.length })}</Text>}
          onPageChange={setPage}
          onPageSizeChange={(value) => {
            setPageSize(value || '15')
            setPage(1)
          }}
        />
      </Box>
    </Box>
  )
}
