// The keyboard shortcuts of the formats (rich-text-editor/keys): Command on Apple devices, and Control on all others.
import { IS_APPLE } from 'lexical'
import type { RichTextEditorFormat } from './rich-text-editor.types'

export type KeyName = RichTextEditorFormat | 'undo' | 'redo'

interface Shortcut {
  /** A capital letter or a figure. */
  key: string
  shift?: true
  alt?: true
}

const SHORTCUTS: Record<KeyName, Shortcut> = {
  bold: { key: 'B' },
  italic: { key: 'I' },
  strike: { key: 'S', shift: true },
  code: { key: 'E' },
  bullets: { key: '8', shift: true },
  numbers: { key: '7', shift: true },
  quote: { key: 'B', shift: true },
  codeBlock: { key: 'C', alt: true },
  // Lexical starts undo and redo. The names are for the tooltips.
  undo: { key: 'Z' },
  redo: IS_APPLE ? { key: 'Z', shift: true } : { key: 'Y' },
}

const FORMATS = (Object.keys(SHORTCUTS) as KeyName[]).filter((name): name is RichTextEditorFormat => name !== 'undo' && name !== 'redo')

const write = (name: KeyName, [command, shift, alt]: readonly [string, string, string], join: string): string => {
  const { key, shift: hasShift, alt: hasAlt } = SHORTCUTS[name]
  return [command, hasShift && shift, hasAlt && alt, key].filter(Boolean).join(join)
}

/** The keys in a tooltip. The signs of Apple are Command, Shift, and Option. */
export const shownKeys = (name: KeyName): string => write(name, IS_APPLE ? ['\u2318', '\u21e7', '\u2325'] : ['Ctrl', 'Shift', 'Alt'], ' ')
/** The keys for assistive technology. */
export const spokenKeys = (name: KeyName): string => write(name, [IS_APPLE ? 'Meta' : 'Control', 'Shift', 'Alt'], '+')

/**
 * The letter or the figure of a key. The letter comes from the layout of the keyboard. When the key gives no Latin letter
 * (a figure with Shift, a letter with Option, or a Russian layout), its place on the keyboard gives the letter.
 */
const letterOf = (event: KeyboardEvent): string => (/^[a-z]$/i.test(event.key) ? event.key.toUpperCase() : event.code.replace(/^(?:Key|Digit)/, ''))

/** The format of a shortcut, or undefined. */
export function formatOfKey(event: KeyboardEvent): RichTextEditorFormat | undefined {
  const command = IS_APPLE ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey
  // AltGr is Control with Alt on Windows: it types a letter, for example in Polish.
  if (!command || event.getModifierState('AltGraph')) return undefined
  const letter = letterOf(event)
  return FORMATS.find((name) => {
    const { key, shift = false, alt = false } = SHORTCUTS[name]
    return key === letter && shift === event.shiftKey && alt === event.altKey
  })
}
