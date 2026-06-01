import { Children, isValidElement, useState } from 'react'
import { ActionIcon, Modal } from '@mantine/core'
import { IconArrowsMaximize, IconCheck, IconCopy, IconExternalLink } from '@tabler/icons-react'
import { DataTable } from 'mantine-datatable'
import ReactMarkdown from 'react-markdown'
import rehypeHighlight from 'rehype-highlight'
import remarkGfm from 'remark-gfm'
import { useTranslation } from 'react-i18next'
import 'highlight.js/styles/github.css'

function isImageUrl(url) {
  return /^(https?:\/\/|data:image\/|blob:|\/)/i.test(url) && (
    /^data:image\//i.test(url)
    || /\.(png|jpe?g|gif|webp|svg)(\?.*)?(#.*)?$/i.test(url)
    || /[?&](format|type)=(png|jpe?g|gif|webp|svg)/i.test(url)
  )
}

function isPreviewableImageSrc(url) {
  return /^(https?:\/\/|data:image\/|blob:|\/)/i.test(url || '')
}

function textFromChildren(children) {
  return Children.toArray(children).map((child) => {
    if (typeof child === 'string' || typeof child === 'number') return String(child)
    if (isValidElement(child)) return textFromChildren(child.props.children)
    return ''
  }).join('')
}

function stripWhitespaceChildren(children) {
  return Children.toArray(children).filter((child) => typeof child !== 'string' || child.trim())
}

function markdownNodeName(node) {
  if (!isValidElement(node)) return ''
  if (typeof node.type === 'string') return node.type
  return node.type?.name || ''
}

function collectMarkdownTableRows(children) {
  const rows = []

  function walk(node) {
    if (!isValidElement(node)) return
    if (markdownNodeName(node) === 'tr') {
      const cells = []
      Children.toArray(node.props.children).forEach((child) => {
        const name = markdownNodeName(child)
        if (name === 'th' || name === 'td') {
          cells.push({
            content: child.props.children,
            text: textFromChildren(child.props.children),
          })
        }
      })
      if (cells.length) rows.push(cells)
      return
    }

    Children.toArray(node.props.children).forEach(walk)
  }

  Children.toArray(children).forEach(walk)
  return rows
}

function MarkdownDataTable({ children }) {
  const rows = collectMarkdownTableRows(children)
  if (!rows.length) return null

  const [header, ...bodyRows] = rows
  const columnCount = Math.max(...rows.map((row) => row.length))
  const columns = Array.from({ length: columnCount }, (_, index) => ({
    accessor: `column_${index}`,
    title: header?.[index]?.content || `Column ${index + 1}`,
    render: (record) => record.cells[index]?.content || '',
  }))
  const records = bodyRows.map((row, rowIndex) => ({ id: rowIndex, cells: row }))

  return (
    <DataTable
      idAccessor="id"
      className="rounded-lg border-[1.5px] border-slate-200 bg-white text-slate-950"
      columns={columns}
      highlightOnHover
      noRecordsText=""
      records={records}
      withColumnBorders
      withTableBorder
    />
  )
}

function ImageBlock({ alt, src }) {
  const { t } = useTranslation()
  const [failed, setFailed] = useState(false)
  const [opened, setOpened] = useState(false)
  const imageAlt = alt || t('workbench.markdown.generatedImage')
  const enlargeImage = t('workbench.markdown.enlargeImage')
  const openImage = t('workbench.markdown.openImage')

  if (!src || failed) {
    return (
      <a className="break-all text-blue-600 underline underline-offset-2" href={src} rel="noreferrer" target="_blank">
        {alt || src}
      </a>
    )
  }

  return (
    <>
      <figure className="group relative my-0 overflow-hidden rounded-lg border border-slate-200 bg-white">
        <button
          aria-label={enlargeImage}
          className="block w-full cursor-zoom-in bg-white p-0"
          onClick={() => setOpened(true)}
          type="button"
        >
          <img
            alt={imageAlt}
            className="max-h-[520px] w-full object-contain"
            loading="lazy"
            onError={() => setFailed(true)}
            src={src}
          />
        </button>
        <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
          <ActionIcon
            aria-label={enlargeImage}
            color="gray"
            size="sm"
            variant="filled"
            onClick={() => setOpened(true)}
          >
            <IconArrowsMaximize size={15} stroke={1.9} />
          </ActionIcon>
          <ActionIcon
            aria-label={openImage}
            color="gray"
            component="a"
            href={src}
            rel="noreferrer"
            size="sm"
            target="_blank"
            variant="filled"
          >
            <IconExternalLink size={15} stroke={1.9} />
          </ActionIcon>
        </div>
        {alt ? <figcaption className="border-t border-slate-100 px-3 py-2 text-xs text-slate-500">{alt}</figcaption> : null}
      </figure>
      <Modal
        centered
        classNames={{
          body: 'overflow-hidden p-4',
          content: 'overflow-hidden',
        }}
        opened={opened}
        size="calc(100vw - 48px)"
        title={imageAlt}
        onClose={() => setOpened(false)}
      >
        <div className="flex h-[calc(100vh-160px)] w-full items-center justify-center overflow-hidden">
          <img
            alt={imageAlt}
            className="h-full w-full object-contain"
            src={src}
          />
        </div>
      </Modal>
    </>
  )
}

function CodeBlock({ children, ...props }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const code = textFromChildren(children)

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1200)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="group relative rounded-lg border border-slate-200 bg-slate-100">
      <button
        aria-label={t('workbench.markdown.copyCode')}
        className="absolute right-2 top-2 z-[1] grid h-7 w-7 place-items-center rounded-md border border-slate-200 bg-white/90 text-slate-600 opacity-0 shadow-sm transition hover:bg-white hover:text-slate-950 group-hover:opacity-100 focus:opacity-100"
        onClick={copyCode}
        type="button"
      >
        {copied ? <IconCheck size={15} stroke={2} /> : <IconCopy size={15} stroke={2} />}
      </button>
      <pre {...props} className="ui-scrollbar my-0 overflow-x-auto rounded-lg px-3 py-2 pr-11 text-[13px] leading-relaxed text-slate-800">
        {children}
      </pre>
    </div>
  )
}

export function InlineCode({ children, className = '', ...props }) {
  return (
    <code
      {...props}
      className={`${className} rounded-[6px] bg-slate-200 px-[3px] py-[1px] text-[0.92em] text-slate-900`}
    >
      {children}
    </code>
  )
}

const components = {
  a({ children, href }) {
    return (
      <a className="break-all text-blue-600 underline underline-offset-2" href={href} rel="noreferrer" target="_blank">
        {children}
      </a>
    )
  },
  blockquote({ children }) {
    return <blockquote className="my-0 border-l-2 border-slate-300 pl-3 text-slate-600">{children}</blockquote>
  },
  code({ children, className, ...props }) {
    const isBlockCode = /(^|\s)(hljs|language-)/.test(className || '')

    if (isBlockCode) return <code {...props} className={`${className || ''} !bg-transparent !p-0`}>{children}</code>
    return <InlineCode {...props} className={className || ''}>{children}</InlineCode>
  },
  img({ alt, src }) {
    if (!isPreviewableImageSrc(src)) {
      return (
        <a className="break-all text-blue-600 underline underline-offset-2" href={src} rel="noreferrer" target="_blank">
          {alt || src}
        </a>
      )
    }
    return <ImageBlock alt={alt} src={src} />
  },
  li({ children }) {
    return <li>{stripWhitespaceChildren(children)}</li>
  },
  ol({ children }) {
    return <ol className="my-0 list-decimal space-y-1 pl-5">{children}</ol>
  },
  pre({ children, ...props }) {
    return <CodeBlock {...props}>{children}</CodeBlock>
  },
  table({ children }) {
    return <MarkdownDataTable>{children}</MarkdownDataTable>
  },
  ul({ children }) {
    return <ul className="my-0 list-disc space-y-1 pl-5">{children}</ul>
  },
}

export default function MarkdownContent({ content }) {
  return (
    <div className="markdown-content space-y-2 leading-relaxed">
      <ReactMarkdown
        components={components}
        rehypePlugins={[rehypeHighlight]}
        remarkPlugins={[remarkGfm]}
      >
        {String(content || '')}
      </ReactMarkdown>
    </div>
  )
}
