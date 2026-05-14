import { Button, Tooltip } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import { globalInteraction } from './uiTokens'

export default function LanguageToggle() {
  const { i18n, t } = useTranslation()
  const language = i18n.resolvedLanguage || i18n.language || 'zh'
  const activeLanguage = language.startsWith('en') ? 'en' : 'zh'

  function toggleLanguage() {
    const nextLanguage = activeLanguage === 'zh' ? 'en' : 'zh'
    localStorage.setItem('crystal-os-language', nextLanguage)
    i18n.changeLanguage(nextLanguage)
  }

  return (
    <Tooltip label={t('language.label')} position="bottom">
      <Button
        className={`h-[38px] min-w-[54px] rounded-[10px] px-3 text-[12px] font-semibold text-dashboard-iconMuted ${globalInteraction.iconButton}`}
        variant="subtle"
        aria-label={t('language.label')}
        onClick={toggleLanguage}
      >
        {activeLanguage === 'zh' ? t('language.chinese') : t('language.english')}
      </Button>
    </Tooltip>
  )
}
