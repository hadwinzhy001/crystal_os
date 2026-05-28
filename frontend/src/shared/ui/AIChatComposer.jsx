import { forwardRef, useEffect, useRef, useState } from 'react'
import { ActionIcon, Box, Textarea, Tooltip } from '@mantine/core'
import { IconPlus, IconSend2 } from '@tabler/icons-react'

const styles = {
  root: 'ui-glass relative rounded-[16px] border border-dashboard-border bg-dashboard-card px-3 shadow-dashboard transition-[padding] duration-200 ease-out',
  rootCompact: 'py-2',
  rootExpanded: 'pb-[58px] pt-2',
  inputWrap: 'min-w-0',
  input: 'max-h-[144px] min-h-[42px] border-0 bg-transparent py-2 text-[16px] leading-6 text-dashboard-text transition-[padding] duration-200 ease-out placeholder:text-dashboard-muted focus:ring-0',
  inputCompact: 'px-[48px]',
  inputExpanded: 'px-0',
  addButton: 'absolute bottom-[11px] left-3 z-20 h-9 min-h-9 w-9 min-w-9 rounded-full border-0 bg-transparent p-0 text-dashboard-text transition-colors duration-200 ease-out hover:bg-dashboard-icon hover:text-dashboard-text',
  addTooltip: 'rounded-[7px] px-2 py-1 text-[12px] font-semibold leading-4',
  sendButton: 'absolute bottom-[11px] right-3 z-20 h-9 w-9 rounded-[10px] bg-dashboard-primary text-white transition-colors duration-200 ease-out disabled:bg-dashboard-icon disabled:text-dashboard-iconMuted',
}

function mergeRefs(...refs) {
  return (node) => {
    refs.forEach((ref) => {
      if (!ref) return
      if (typeof ref === 'function') {
        ref(node)
      } else {
        ref.current = node
      }
    })
  }
}

const AIChatComposer = forwardRef(function AIChatComposer({
  addLabel = 'Add files and more',
  addTooltipPosition = 'top',
  className = '',
  disabled = false,
  maxRows = 6,
  minRows = 1,
  onAddInput,
  onChange,
  onKeyDown,
  onSubmit,
  placeholder,
  sendLabel = 'Send',
  textareaLabel = 'Message',
  value,
}, forwardedRef) {
  const [expanded, setExpanded] = useState(false)
  const textareaRef = useRef(null)

  useEffect(() => {
    function updateExpanded() {
      const input = textareaRef.current
      if (!input) {
        setExpanded(false)
        return
      }

      const style = window.getComputedStyle(input)
      const lineHeight = Number.parseFloat(style.lineHeight) || 24
      const padding = (Number.parseFloat(style.paddingTop) || 0) + (Number.parseFloat(style.paddingBottom) || 0)
      const singleLineHeight = lineHeight + padding
      setExpanded(Boolean(value) && (String(value).includes('\n') || input.scrollHeight > singleLineHeight + 4))
    }

    const frameId = window.requestAnimationFrame(updateExpanded)
    window.addEventListener('resize', updateExpanded)
    return () => {
      window.cancelAnimationFrame(frameId)
      window.removeEventListener('resize', updateExpanded)
    }
  }, [value])

  function handleKeyDown(event) {
    onKeyDown?.(event)
    if (event.defaultPrevented) return

    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      submit()
    }
  }

  function submit() {
    if (disabled || !String(value || '').trim()) return
    onSubmit?.(value)
  }

  return (
    <Box className={`${className} ${styles.root} ${expanded ? styles.rootExpanded : styles.rootCompact}`}>
      <Textarea
        aria-label={textareaLabel}
        autosize
        className={styles.inputWrap}
        classNames={{ input: `${styles.input} ${expanded ? styles.inputExpanded : styles.inputCompact}` }}
        disabled={disabled}
        maxRows={maxRows}
        minRows={minRows}
        placeholder={placeholder}
        ref={mergeRefs(textareaRef, forwardedRef)}
        value={value}
        onChange={onChange}
        onKeyDown={handleKeyDown}
      />
      <Tooltip
        label={addLabel}
        color="dark"
        position={addTooltipPosition}
        classNames={{ tooltip: styles.addTooltip }}
        offset={6}
        arrowSize={6}
        withArrow
      >
        <ActionIcon
          aria-label={addLabel}
          className={styles.addButton}
          disabled={disabled || !onAddInput}
          variant="subtle"
          onClick={onAddInput}
        >
          <IconPlus size={22} stroke={1.8} />
        </ActionIcon>
      </Tooltip>
      <ActionIcon
        aria-label={sendLabel}
        className={styles.sendButton}
        disabled={!String(value || '').trim() || disabled}
        onClick={submit}
      >
        <IconSend2 size={18} stroke={1.9} />
      </ActionIcon>
    </Box>
  )
})

export default AIChatComposer
