import { useTranslation } from 'react-i18next'
import LanguageToggle from '../../shared/ui/LanguageToggle'
import ThemeToggle from '../../shared/ui/ThemeToggle'
import ProductTopBar from '../../shared/shell/ProductTopBar'

export default function TopBar({ showGreetingIcon = true, subtitle, title }) {
  const { t } = useTranslation()
  const resolvedTitle = title || t('topBar.greeting')
  const resolvedSubtitle = subtitle || t('topBar.subtitle')

  return (
    <ProductTopBar
      actions={<><LanguageToggle /><ThemeToggle /></>}
      notificationAriaLabel={t('topBar.notifications')}
      notificationLabel="2"
      searchAriaLabel={t('topBar.searchLabel')}
      searchPlaceholder={t('topBar.searchPlaceholder')}
      showGreetingIcon={showGreetingIcon}
      subtitle={resolvedSubtitle}
      title={resolvedTitle}
    />
  )
}
