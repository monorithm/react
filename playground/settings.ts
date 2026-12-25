// The settings of the playground: the axes of the language on the root of the document, thus a portal has them too.
import { useEffect, useState } from 'react'

export const axes = {
  theme: ['system', 'dark', 'light'],
  density: ['system', 'pointer', 'touch'],
  dir: ['ltr', 'rtl'],
  motion: ['system', 'reduced'],
} as const

export type Settings = { [K in keyof typeof axes]: (typeof axes)[K][number] }

const KEY = 'monorithm-playground'
const initial: Settings = { theme: 'system', density: 'system', dir: 'ltr', motion: 'system' }

function read(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, string>
    const out: Record<string, string> = { ...initial }
    for (const [axis, values] of Object.entries(axes)) {
      const value = saved[axis]
      if (value && (values as readonly string[]).includes(value)) out[axis] = value
    }
    return out as Settings
  } catch {
    return initial
  }
}

/** Puts the settings on an element. The value system removes the attribute: the media query then selects the context. */
export function apply(root: HTMLElement, settings: Settings): void {
  root.dir = settings.dir
  for (const axis of ['theme', 'density', 'motion'] as const) {
    if (settings[axis] === 'system') root.removeAttribute(`data-${axis}`)
    else root.setAttribute(`data-${axis}`, settings[axis])
  }
}

export function useSettings(): [Settings, <K extends keyof Settings>(axis: K, value: Settings[K]) => void] {
  const [settings, setSettings] = useState(read)
  useEffect(() => {
    apply(document.documentElement, settings)
    localStorage.setItem(KEY, JSON.stringify(settings))
  }, [settings])
  return [settings, (axis, value) => setSettings((s) => ({ ...s, [axis]: value }))]
}
