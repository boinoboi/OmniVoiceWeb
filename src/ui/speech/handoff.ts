export type HandoffTarget = 'translate' | 'speak'

export interface Handoff {
  text: string
  lang?: string
}

const key = (t: HandoffTarget) => `ov.handoff.${t}`

export const setHandoff = (target: HandoffTarget, value: Handoff): void => {
  try {
    sessionStorage.setItem(key(target), JSON.stringify(value))
  } catch {
    // sessionStorage unavailable: navigation still works, text is just not prefilled
  }
}

export const peekHandoff = (target: HandoffTarget): Handoff | null => {
  try {
    const raw = sessionStorage.getItem(key(target))
    const v = raw ? (JSON.parse(raw) as Handoff) : null
    return v && typeof v.text === 'string' ? v : null
  } catch {
    return null
  }
}

export const clearHandoff = (target: HandoffTarget): void => {
  try {
    sessionStorage.removeItem(key(target))
  } catch {
    // ignore
  }
}

export const goTo = (tab: HandoffTarget): void => {
  window.location.hash = `#/${tab}`
}

export const loadPref = <T extends object>(name: string, fallback: T): T => {
  try {
    return { ...fallback, ...(JSON.parse(localStorage.getItem(name) ?? '{}') as Partial<T>) }
  } catch {
    return fallback
  }
}

export const savePref = (name: string, value: object): void => {
  try {
    localStorage.setItem(name, JSON.stringify(value))
  } catch {
    // ignore
  }
}
