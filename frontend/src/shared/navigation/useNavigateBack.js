import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

export default function useNavigateBack(fallbackPath = '/') {
  const navigate = useNavigate()

  return useCallback(() => {
    if (window.history.length > 1) {
      navigate(-1)
      return
    }

    navigate(fallbackPath, { replace: true })
  }, [fallbackPath, navigate])
}
