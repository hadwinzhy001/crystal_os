import { Switch } from '@mantine/core'

export default function OnOffSwitch({
  checked,
  className = '',
  onChange,
  ...props
}) {
  return (
    <Switch
      checked={checked}
      className={`flex-none ${className}`}
      classNames={{
        track: 'border-0',
        trackLabel: 'text-[9px] font-bold tracking-[0.02em]',
        thumb: 'border-0 shadow-[0_1px_4px_rgba(30,44,80,0.16)]',
      }}
      offLabel="OFF"
      onChange={(event) => {
        onChange?.(event.currentTarget.checked, event)
      }}
      onLabel="ON"
      size="md"
      withThumbIndicator={false}
      {...props}
    />
  )
}
