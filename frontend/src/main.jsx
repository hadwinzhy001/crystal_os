import React from 'react'
import { createRoot } from 'react-dom/client'
import { MantineProvider, createTheme } from '@mantine/core'
import { Notifications } from '@mantine/notifications'
import '@mantine/core/styles.css'
import '@mantine/notifications/styles.css'
import 'mantine-datatable/styles.css'
import App from './App'
import './i18n'
import './styles/tokens.css'
import './styles/global.css'

const theme = createTheme({
  fontWeights: {
    medium: '500',
  },
})

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {/* Mantine 主题统一放在应用根部，页面模块只消费主题结果。 */}
    <MantineProvider defaultColorScheme="light" deduplicateInlineStyles theme={theme}>
      <Notifications position="top-right" />
      <App />
    </MantineProvider>
  </React.StrictMode>
)
