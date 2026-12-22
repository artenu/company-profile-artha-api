import { useEffect, useRef } from 'react'
import { useBlocker } from 'react-router'

/**
 * Asks before leaving the page while `dirty`. Returns a ref: set `.current = true` just before
 * navigating away on purpose (after saving), so that navigation isn't questioned.
 */
export function useUnsavedChangesPrompt(dirty) {
  const leaving = useRef(false)
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && !leaving.current && currentLocation.pathname !== nextLocation.pathname,
  )

  useEffect(() => {
    if (blocker.state !== 'blocked') return
    if (confirm('Leave this page? Your unsaved changes will be lost.')) blocker.proceed()
    else blocker.reset()
  }, [blocker])

  return leaving
}
