import { useEffect, useState } from 'react'
import { Button, Group, Modal, Stack, Text } from '@mantine/core'
import { IconTrash } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

export default function ConfirmDeleteModal({
  cancelLabel,
  confirmLabel,
  message,
  onClose,
  onConfirm,
  opened,
  title,
}) {
  const [submitting, setSubmitting] = useState(false)
  const { t } = useTranslation()

  useEffect(() => {
    if (!opened) setSubmitting(false)
  }, [opened])

  async function handleConfirm() {
    setSubmitting(true)
    try {
      await onConfirm?.()
      onClose?.()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal opened={opened} onClose={onClose} title={title || t('common.deleteConfirmTitle')} centered>
      <Stack gap={16}>
        <Text className="text-sm font-normal leading-relaxed text-dashboard-textSoft">
          {message || t('common.deleteConfirmMessage')}
        </Text>
        <Group className="justify-end gap-2">
          <Button color="red" loading={submitting} leftSection={<IconTrash size={16} stroke={1.8} />} onClick={handleConfirm}>
            {confirmLabel || t('common.delete')}
          </Button>
          <Button variant="subtle" disabled={submitting} onClick={onClose}>{cancelLabel || t('common.cancel')}</Button>
        </Group>
      </Stack>
    </Modal>
  )
}
