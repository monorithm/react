// The texts of the Rich text editor. The app gives them in its own language with the property messages.
import type { RichTextEditorFormat } from './rich-text-editor.types'

export interface RichTextEditorMessages {
  /** The names of the formats: the names of the buttons, and the words of the announcements. */
  formats: Record<RichTextEditorFormat, string>
  /** The name of a block with no format, in the footer. */
  paragraph: string
  /** The name of the toolbar. */
  toolbar: string
  /** The name of the menu at the selection. */
  selectionMenu: string
  undo: string
  redo: string
  /** The button that opens undo and redo in a narrow toolbar. */
  more: string
  /** Assistive technology speaks this text after a change of a format, for example "Bold on" (rich-text-editor/announce). */
  on: (format: string) => string
  off: (format: string) => string
  /** The count in the footer. The numbers have the format of the locale. */
  count: (count: string, limit: string | undefined, amount: number) => string
  /** The error of a text that is longer than the limit. Assistive technology also speaks it when the text becomes too long. */
  overLimit: (over: string, amount: number) => string
  /** How to go out of the text with the keyboard, for assistive technology (rich-text-editor/escape). */
  leave: string
  /** The same for the full-screen editor. Escape closes it when the text has no change (rich-text-editor/draft). */
  leaveScreen: string
  /** The button that opens the full-screen editor. */
  edit: (label: string) => string
  cancel: string
  done: string
}

/** The texts in English. */
export const englishMessages: RichTextEditorMessages = {
  formats: {
    bold: 'Bold',
    italic: 'Italic',
    strike: 'Strikethrough',
    code: 'Inline code',
    bullets: 'Bulleted list',
    numbers: 'Numbered list',
    quote: 'Quote',
    codeBlock: 'Code block',
  },
  paragraph: 'Paragraph',
  toolbar: 'Formats',
  selectionMenu: 'Text formats',
  undo: 'Undo',
  redo: 'Redo',
  more: 'More',
  on: (format) => `${format} on`,
  off: (format) => `${format} off`,
  count: (count, limit, amount) => (limit === undefined ? `${count} ${amount === 1 ? 'character' : 'characters'}` : `${count} of ${limit} characters`),
  overLimit: (over, amount) => `${over} ${amount === 1 ? 'character' : 'characters'} over the limit`,
  leave: 'Press Escape to go to the formats. Then press Tab to go to the next control.',
  leaveScreen: 'After a change, Escape goes to the formats, and Tab then goes to the next control. With no change, Escape closes the editor.',
  edit: (label) => `Edit ${label}`,
  cancel: 'Cancel',
  done: 'Done',
}
