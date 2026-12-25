// The types of the Rich text editor (contract: ir/contracts/rich-text-editor.json).
import type { ProseMark } from '../prose'

/** The formats of a block. A paragraph has none of them. */
export type RichTextEditorBlock = 'bullets' | 'numbers' | 'quote' | 'codeBlock'
/** The eight formats (rich-text-editor/formats). */
export type RichTextEditorFormat = ProseMark | RichTextEditorBlock

/** The groups of the toolbar (rich-text-editor/toolbar). */
export const MARKS = ['bold', 'italic', 'strike', 'code'] as const satisfies readonly RichTextEditorFormat[]
export const BLOCKS = ['bullets', 'numbers', 'quote', 'codeBlock'] as const satisfies readonly RichTextEditorFormat[]

export const isMark = (format: RichTextEditorFormat): format is ProseMark => (MARKS as readonly RichTextEditorFormat[]).includes(format)

/** The state of the text that comes with each change of the value. */
export interface RichTextEditorDetail {
  /** The number of characters that the reader sees, not the marks (rich-text-editor/count). */
  count: number
  /** The text is longer than the limit. Make Save not available (rich-text-editor/limit). */
  overLimit: boolean
}
