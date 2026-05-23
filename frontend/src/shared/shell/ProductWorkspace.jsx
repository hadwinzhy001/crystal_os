import { Box, Stack } from '@mantine/core'

export const productPageFrame = 'px-[18px] pb-[18px] pl-6 max-[1280px]:pl-5 max-[1024px]:px-4 max-[1024px]:pb-[18px]'

export function ProductWorkspaceLayout({ children, loading = false, rightPanel = null }) {
  return (
    <Box component="section" className={`grid min-h-0 grid-cols-workspace gap-[18px] overflow-hidden ${productPageFrame} max-[1280px]:grid-cols-[minmax(0,1fr)_300px] max-[1024px]:grid-cols-1 max-[1024px]:overflow-auto`} aria-busy={loading} aria-label="Workspace">
      <Stack className="flex h-full min-h-0 min-w-0 flex-col gap-3.5 overflow-hidden pr-0.5 max-[1024px]:overflow-hidden">
        {children}
      </Stack>
      {rightPanel}
    </Box>
  )
}

export function ProductWorkspaceSection({ ariaLabel, children, className = '' }) {
  return (
    <Box component="section" className={`min-h-0 overflow-auto ${productPageFrame} ${className}`} aria-label={ariaLabel}>
      {children}
    </Box>
  )
}
