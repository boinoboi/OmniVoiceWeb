import { useCallback, useEffect, useState } from 'react'

export const TAB_IDS = ['speak', 'listen', 'translate', 'converse', 'models', 'lab'] as const
export type TabId = (typeof TAB_IDS)[number]

const parse = (): TabId => {
  const id = window.location.hash.replace(/^#\/?/, '')
  return (TAB_IDS as readonly string[]).includes(id) ? (id as TabId) : 'speak'
}

export function useHashRoute() {
  const [tab, setTab] = useState<TabId>(parse)
  useEffect(() => {
    const on = () => setTab(parse())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  const go = useCallback((id: TabId) => {
    window.location.hash = `#/${id}`
  }, [])
  return [tab, go] as const
}

export function useOnline() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])
  return online
}
