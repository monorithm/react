// The model of a text with the eight formats (contract: ir/contracts/prose.json). It can hold only these formats. Thus a
// text that goes through the model has no HTML, no link, and no image (prose/allowlist).

/** The text formats. Inline code takes no other format (prose/inline-code). */
export type ProseMark = 'bold' | 'italic' | 'strike' | 'code'

/** A part of a text with the same formats. The character \n is a line break. */
export interface ProseRun {
  text: string
  marks: readonly ProseMark[]
}

export type ProseListType = 'bullets' | 'numbers'

/** A list of the second level. A list has two levels or less (prose/list). */
export interface ProseSublist {
  type: ProseListType
  /** The first number of a list with numbers. The default is 1. */
  start?: number
  items: readonly { runs: readonly ProseRun[] }[]
}

export interface ProseItem {
  runs: readonly ProseRun[]
  list?: ProseSublist
}

export interface ProseList {
  type: ProseListType
  start?: number
  items: readonly ProseItem[]
}

export type ProseBlock =
  | { type: 'paragraph'; runs: readonly ProseRun[] }
  | ProseList
  | { type: 'quote'; runs: readonly ProseRun[] }
  | { type: 'code'; text: string }
