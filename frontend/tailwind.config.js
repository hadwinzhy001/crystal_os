/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        dashboard: {
          active: 'var(--dashboard-active-bg)',
          border: 'var(--dashboard-border)',
          card: 'var(--dashboard-card-bg)',
          control: 'var(--dashboard-control-bg)',
          hover: 'var(--dashboard-hover-bg)',
          icon: 'var(--dashboard-icon-bg)',
          iconMuted: 'var(--dashboard-icon-muted)',
          muted: 'var(--dashboard-muted)',
          pageBg: 'var(--dashboard-page-bg)',
          panel: 'var(--dashboard-panel-bg)',
          primary: 'var(--dashboard-primary)',
          text: 'var(--dashboard-text)',
          textSoft: 'var(--dashboard-text-soft)',
        },
      },
      boxShadow: {
        dashboard: 'var(--dashboard-shadow-card)',
      },
      fontFamily: {
        sans: ['SF Pro Display', 'SF Pro Text', 'PingFang SC', 'Helvetica Neue', 'Arial', 'sans-serif'],
      },
      gridTemplateColumns: {
        workspace: 'minmax(0, 1fr) var(--dashboard-right-panel-width)',
      },
    },
  },
  plugins: [],
}
