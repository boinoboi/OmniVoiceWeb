import { useEffect, useState } from 'react'
import { detectDevice } from '../../engine/capabilities'

interface InstallEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let deferred: InstallEvent | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as InstallEvent
    emit()
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    emit()
  })
}

const standalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

export function useInstall() {
  const [, setTick] = useState(0)
  useEffect(() => {
    const l = () => setTick((n) => n + 1)
    listeners.add(l)
    return () => void listeners.delete(l)
  }, [])
  const ios = detectDevice().ios
  const hidden = standalone()
  return {
    canPrompt: !hidden && deferred !== null,
    iosHint: !hidden && ios && deferred === null,
    install: async () => {
      const e = deferred
      if (!e) return
      await e.prompt()
      await e.userChoice
      deferred = null
      emit()
    },
  }
}
