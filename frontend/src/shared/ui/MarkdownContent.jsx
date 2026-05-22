import { useState } from 'react'
import { ActionIcon, Modal } from '@mantine/core'
import { IconArrowsMaximize, IconCheck, IconCopy, IconExternalLink } from '@tabler/icons-react'
import hljs from 'highlight.js/lib/core'
import bash from 'highlight.js/lib/languages/bash'
import css from 'highlight.js/lib/languages/css'
import diff from 'highlight.js/lib/languages/diff'
import dockerfile from 'highlight.js/lib/languages/dockerfile'
import javascript from 'highlight.js/lib/languages/javascript'
import json from 'highlight.js/lib/languages/json'
import markdown from 'highlight.js/lib/languages/markdown'
import python from 'highlight.js/lib/languages/python'
import sql from 'highlight.js/lib/languages/sql'
import typescript from 'highlight.js/lib/languages/typescript'
import xml from 'highlight.js/lib/languages/xml'
import yaml from 'highlight.js/lib/languages/yaml'
import 'highlight.js/styles/github.css'

hljs.registerLanguage('bash', bash)
hljs.registerLanguage('css', css)
hljs.registerLanguage('diff', diff)
hljs.registerLanguage('dockerfile', dockerfile)
hljs.registerLanguage('html', xml)
hljs.registerLanguage('javascript', javascript)
hljs.registerLanguage('json', json)
hljs.registerLanguage('markdown', markdown)
hljs.registerLanguage('python', python)
hljs.registerLanguage('sql', sql)
hljs.registerLanguage('typescript', typescript)
hljs.registerLanguage('xml', xml)
hljs.registerLanguage('yaml', yaml)

function normalizeLanguage(language) {
  const value = String(language || '').toLowerCase()
  if (['js', 'jsx', 'javascript'].includes(value)) return 'javascript'
  if (['ts', 'tsx', 'typescript'].includes(value)) return 'typescript'
  if (['py', 'python'].includes(value)) return 'python'
  if (['sh', 'shell', 'zsh', 'bash'].includes(value)) return 'bash'
  if (['html', 'xml'].includes(value)) return 'html'
  if (['md', 'markdown'].includes(value)) return 'markdown'
  if (['yml', 'yaml'].includes(value)) return 'yaml'
  if (['docker', 'dockerfile'].includes(value)) return 'dockerfile'
  return value
}

function getHighlightedCode(code, language) {
  const normalizedLanguage = normalizeLanguage(language)
  if (normalizedLanguage && hljs.getLanguage(normalizedLanguage)) {
    return hljs.highlight(code, { language: normalizedLanguage, ignoreIllegals: true }).value
  }
  return hljs.highlightAuto(code).value
}

function isImageUrl(url) {
  return /^(https?:\/\/|data:image\/|blob:|\/)/i.test(url) && (
    /^data:image\//i.test(url)
    || /\.(png|jpe?g|gif|webp|svg)(\?.*)?(#.*)?$/i.test(url)
    || /[?&](format|type)=(png|jpe?g|gif|webp|svg)/i.test(url)
  )
}

function ImageBlock({ alt, src }) {
  const [failed, setFailed] = useState(false)
  const [opened, setOpened] = useState(false)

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
          aria-label="Enlarge image"
          className="block w-full cursor-zoom-in bg-white p-0"
          onClick={() => setOpened(true)}
          type="button"
        >
          <img
            alt={alt || 'Generated image'}
            className="max-h-[520px] w-full object-contain"
            loading="lazy"
            onError={() => setFailed(true)}
            src={src}
          />
        </button>
        <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
          <ActionIcon
            aria-label="Enlarge image"
            color="gray"
            size="sm"
            variant="filled"
            onClick={() => setOpened(true)}
          >
            <IconArrowsMaximize size={15} stroke={1.9} />
          </ActionIcon>
          <ActionIcon
            aria-label="Open image in new tab"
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
        opened={opened}
        size="calc(100vw - 48px)"
        title={alt || 'Generated image'}
        onClose={() => setOpened(false)}
      >
        <img
          alt={alt || 'Generated image'}
          className="max-h-[calc(100vh-160px)] w-full object-contain"
          src={src}
        />
      </Modal>
    </>
  )
}

function renderInlineMarkdown(text) {
  const parts = []
  const pattern = /(!\[[^\]]*\]\([^)]+\)|`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g
  let lastIndex = 0
  let match

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) parts.push(text.slice(lastIndex, match.index))

    const token = match[0]
    if (token.startsWith('![')) {
      const image = token.match(/^!\[([^\]]*)\]\(([^)]+)\)$/)
      if (image && isImageUrl(image[2])) {
        parts.push(<ImageBlock alt={image[1]} key={`${match.index}-image`} src={image[2]} />)
      } else {
        parts.push(token)
      }
    } else if (token.startsWith('`')) {
      parts.push(
        <code className="rounded bg-slate-100 px-1 py-0.5 text-[0.92em] text-slate-900" key={`${match.index}-code`}>
          {token.slice(1, -1)}
        </code>,
      )
    } else if (token.startsWith('**')) {
      parts.push(<strong key={`${match.index}-strong`}>{token.slice(2, -2)}</strong>)
    } else {
      const link = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
      if (link) {
        parts.push(
          <a className="text-blue-600 underline underline-offset-2" href={link[2]} key={`${match.index}-link`} rel="noreferrer" target="_blank">
            {link[1]}
          </a>,
        )
      }
    }

    lastIndex = pattern.lastIndex
  }

  if (lastIndex < text.length) parts.push(text.slice(lastIndex))
  return parts.length ? parts : text
}

function CodeBlock({ code, language }) {
  const [copied, setCopied] = useState(false)
  const highlightedCode = getHighlightedCode(code, language)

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
        aria-label="Copy code"
        className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-md border border-slate-200 bg-white/90 text-slate-600 opacity-0 shadow-sm transition hover:bg-white hover:text-slate-950 group-hover:opacity-100 focus:opacity-100"
        onClick={copyCode}
        type="button"
      >
        {copied ? <IconCheck size={15} stroke={2} /> : <IconCopy size={15} stroke={2} />}
      </button>
      <pre className="ui-scrollbar my-0 overflow-x-auto rounded-lg px-3 py-2 pr-11 text-[13px] leading-relaxed text-slate-800">
        {language ? <div className="mb-1 text-[11px] uppercase tracking-wide text-slate-500">{language}</div> : null}
        <code
          className={`hljs language-${normalizeLanguage(language) || 'plaintext'} !bg-transparent !p-0`}
          dangerouslySetInnerHTML={{ __html: highlightedCode }}
        />
      </pre>
    </div>
  )
}

function flushParagraph(blocks, paragraph) {
  if (!paragraph.length) return
  blocks.push(
    <div className="my-0 whitespace-pre-wrap" key={`p-${blocks.length}`}>
      {renderInlineMarkdown(paragraph.join('\n'))}
    </div>,
  )
  paragraph.length = 0
}

function flushList(blocks, listItems, ordered) {
  if (!listItems.length) return
  const ListTag = ordered ? 'ol' : 'ul'
  blocks.push(
    <ListTag className={`my-0 space-y-1 pl-5 ${ordered ? 'list-decimal' : 'list-disc'}`} key={`list-${blocks.length}`}>
      {listItems.map((item, index) => (
        <li key={`${index}-${item}`}>{renderInlineMarkdown(item)}</li>
      ))}
    </ListTag>,
  )
  listItems.length = 0
}

function flushCode(blocks, codeLines, codeLang) {
  const code = codeLines.join('\n')
  blocks.push(
    <CodeBlock code={code} key={`code-${blocks.length}`} language={codeLang} />,
  )
  codeLines.length = 0
}

function flushImage(blocks, alt, src) {
  blocks.push(<ImageBlock alt={alt} key={`img-${blocks.length}`} src={src} />)
}

export default function MarkdownContent({ content }) {
  const lines = String(content || '').split(/\r?\n/)
  const blocks = []
  const paragraph = []
  const unorderedItems = []
  const orderedItems = []
  const codeLines = []
  let inCode = false
  let codeLang = ''

  for (const line of lines) {
    const fence = line.match(/^```([A-Za-z0-9_-]+)?\s*$/)
    if (fence) {
      if (inCode) {
        flushCode(blocks, codeLines, codeLang)
        codeLang = ''
        inCode = false
      } else {
        flushParagraph(blocks, paragraph)
        flushList(blocks, unorderedItems, false)
        flushList(blocks, orderedItems, true)
        codeLang = fence[1] || ''
        inCode = true
      }
      continue
    }

    if (inCode) {
      codeLines.push(line)
      continue
    }

    if (!line.trim()) {
      flushParagraph(blocks, paragraph)
      flushList(blocks, unorderedItems, false)
      flushList(blocks, orderedItems, true)
      continue
    }

    const image = line.match(/^!\[([^\]]*)\]\(([^)]+)\)$/)
    if (image && isImageUrl(image[2])) {
      flushParagraph(blocks, paragraph)
      flushList(blocks, unorderedItems, false)
      flushList(blocks, orderedItems, true)
      flushImage(blocks, image[1], image[2])
      continue
    }

    const imageUrl = line.trim()
    if (isImageUrl(imageUrl)) {
      flushParagraph(blocks, paragraph)
      flushList(blocks, unorderedItems, false)
      flushList(blocks, orderedItems, true)
      flushImage(blocks, '', imageUrl)
      continue
    }

    const heading = line.match(/^(#{1,3})\s+(.+)$/)
    if (heading) {
      flushParagraph(blocks, paragraph)
      flushList(blocks, unorderedItems, false)
      flushList(blocks, orderedItems, true)
      const size = heading[1].length === 1 ? 'text-lg' : heading[1].length === 2 ? 'text-base' : 'text-sm'
      blocks.push(<p className={`my-0 font-semibold ${size}`} key={`h-${blocks.length}`}>{renderInlineMarkdown(heading[2])}</p>)
      continue
    }

    const unordered = line.match(/^\s*[-*]\s+(.+)$/)
    if (unordered) {
      flushParagraph(blocks, paragraph)
      flushList(blocks, orderedItems, true)
      unorderedItems.push(unordered[1])
      continue
    }

    const ordered = line.match(/^\s*\d+\.\s+(.+)$/)
    if (ordered) {
      flushParagraph(blocks, paragraph)
      flushList(blocks, unorderedItems, false)
      orderedItems.push(ordered[1])
      continue
    }

    const quote = line.match(/^>\s?(.+)$/)
    if (quote) {
      flushParagraph(blocks, paragraph)
      flushList(blocks, unorderedItems, false)
      flushList(blocks, orderedItems, true)
      blocks.push(
        <blockquote className="my-0 border-l-2 border-slate-300 pl-3 text-slate-600" key={`q-${blocks.length}`}>
          {renderInlineMarkdown(quote[1])}
        </blockquote>,
      )
      continue
    }

    flushList(blocks, unorderedItems, false)
    flushList(blocks, orderedItems, true)
    paragraph.push(line)
  }

  if (inCode) flushCode(blocks, codeLines, codeLang)
  flushParagraph(blocks, paragraph)
  flushList(blocks, unorderedItems, false)
  flushList(blocks, orderedItems, true)

  return <div className="space-y-2 leading-relaxed">{blocks.length ? blocks : content}</div>
}
