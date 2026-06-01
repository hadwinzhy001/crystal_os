import { Box, Button, Card, Group, Stack, Text, Title, useComputedColorScheme } from '@mantine/core'
import { IconAlertTriangle, IconArrowLeft, IconHome, IconRefresh } from '@tabler/icons-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import bgDarkImage from '../assets/app-bg-dark.webp'
import bgLightImage from '../assets/app-bg-light.webp'
import useNavigateBack from '../shared/navigation/useNavigateBack'

export default function ErrorPage({ status = '500' }) {
  const colorScheme = useComputedColorScheme('light')
  const navigateBack = useNavigateBack()
  const { t } = useTranslation()
  const bgImage = colorScheme === 'dark' ? bgDarkImage : bgLightImage
  const isBadRequest = status === '400'
  const isNotFound = status === '404'
  const title = isBadRequest ? t('errors.badRequest.title') : isNotFound ? t('errors.notFound.title') : t('errors.serverError.title')
  const description = isBadRequest ? t('errors.badRequest.description') : isNotFound ? t('errors.notFound.description') : t('errors.serverError.description')

  return (
    <main className="flex min-h-screen min-w-80 items-center justify-center bg-cover bg-center bg-no-repeat px-5 py-8" style={{ backgroundImage: `url(${bgImage})` }}>
      <Card component="section" className="w-[min(560px,calc(100vw-40px))] rounded-[18px] border border-[var(--surface-glass-border)] bg-[var(--surface-glass)] px-8 py-9 shadow-[var(--shadow-glass-card)] backdrop-blur-[22px]" radius="md" shadow="none">
        <Stack align="center" gap={20}>
          <Box className="grid h-14 w-14 place-items-center rounded-[14px] bg-[#eef4ff] text-[#1167ff]">
            <IconAlertTriangle size={30} stroke={1.8} />
          </Box>
          <Stack align="center" gap={8}>
            <Text className="text-[13px] font-normal text-[#60708c]">{t('errors.statusCode', { status })}</Text>
            <Title order={1} className="m-0 text-center text-[28px] font-semibold leading-tight text-[#1f2d44]">{title}</Title>
            <Text className="max-w-[420px] text-center text-[14px] font-normal leading-relaxed text-[#60708c]">{description}</Text>
          </Stack>
          <Group className="justify-center gap-3" wrap="wrap">
            <Button
              className="h-11 rounded-[8px] bg-[#1167ff] px-5 text-[14px] font-normal text-white"
              component={Link}
              leftSection={<IconHome size={16} stroke={1.9} />}
              to="/"
            >
              {t('errors.goHome')}
            </Button>
            {isBadRequest || isNotFound ? (
              <Button
                className="h-11 rounded-[8px] border border-[#dbe4f2] bg-white px-5 text-[14px] font-normal text-[#34435c] hover:!bg-white"
                leftSection={<IconArrowLeft size={16} stroke={1.9} />}
                variant="default"
                onClick={navigateBack}
              >
                {t('errors.goBack')}
              </Button>
            ) : (
              <Button
                className="h-11 rounded-[8px] border border-[#dbe4f2] bg-white px-5 text-[14px] font-normal text-[#34435c]"
                leftSection={<IconRefresh size={16} stroke={1.9} />}
                variant="default"
                onClick={() => window.location.reload()}
              >
                {t('errors.retry')}
              </Button>
            )}
          </Group>
        </Stack>
      </Card>
    </main>
  )
}
