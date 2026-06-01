import { Box } from '@mantine/core'

export default function ProductAppShell({ backgroundImage = '', children, sidebar, sidebarCollapsed = false }) {
  const gridClassName = sidebarCollapsed
    ? 'grid h-screen w-screen grid-cols-[80px_minmax(0,1fr)] overflow-hidden bg-dashboard-pageBg bg-cover bg-center bg-no-repeat text-dashboard-text [background-blend-mode:var(--app-background-blend-mode)] max-[1024px]:grid-cols-[68px_minmax(0,1fr)]'
    : 'grid h-screen w-screen grid-cols-[var(--dashboard-sidebar-width)_minmax(0,1fr)] overflow-hidden bg-dashboard-pageBg bg-cover bg-center bg-no-repeat text-dashboard-text [background-blend-mode:var(--app-background-blend-mode)] max-[1280px]:grid-cols-[80px_minmax(0,1fr)] max-[1024px]:grid-cols-[68px_minmax(0,1fr)]'

  return (
    <Box
      className={gridClassName}
      style={backgroundImage ? { backgroundImage: `url(${backgroundImage})` } : undefined}
    >
      {sidebar}
      <main className="grid h-screen min-w-0 grid-rows-[var(--dashboard-topbar-height)_minmax(0,1fr)]">
        {children}
      </main>
    </Box>
  )
}
