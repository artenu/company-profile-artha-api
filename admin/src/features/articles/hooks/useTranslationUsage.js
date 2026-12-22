import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/api'

/**
 * The DeepL quota: { configured, used, limit }, or null while loading or when it could not be
 * read. `refresh` reads it again (after a translation).
 */
export function useTranslationUsage() {
  const [usage, setUsage] = useState(null)

  const refresh = useCallback(() => {
    api.translationUsage().then(setUsage, () => setUsage(null))
  }, [])

  useEffect(refresh, [refresh])

  return [usage, refresh]
}
