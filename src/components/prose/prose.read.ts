// The reader of a saved text (contract: ir/contracts/prose.json). It changes Markdown to the model of the eight formats. It
// obeys the rules of CommonMark for paragraphs, lists, quotes, and code blocks. All other parts stay as text: a heading, a
// link, an image, a table, and HTML (prose/allowlist).
import { readRuns } from './prose.inline'
import { linesOf, runsOf, trimGaps } from './prose.runs'
import type { ProseBlock, ProseItem, ProseList, ProseRun, ProseSublist } from './prose.types'

const FENCE = /^( {0,3})(`{3,}|~{3,})(.*)$/
const QUOTE = /^(?: {0,3}> ?)+/
const ITEM = /^( {0,3})([-*+]|(\d{1,9})[.)])( *)(.*)$/
const HEADING = /^ {0,3}#{1,6}(?: |$)/
/** A list in a list in a list has no end. After this depth, all is text. */
const DEEPEST = 8

/** True for a line with only spaces and tabs. A no-break space is a text. */
const isBlank = (line: string): boolean => /^[ \t]*$/.test(line)
/** A tab at the start of a line is an indent of four spaces. A tab after the sign of an item is one space. */
const openTabs = (line: string): string =>
  line.includes('\t') ? line.replace(/^[ \t]+/, (lead) => lead.replaceAll('\t', '    ')).replace(/^( *(?:[-*+]|\d{1,9}[.)]))\t/, '$1 ') : line
/** A line of three or more of the same sign, for example ---. It has no format here, thus it is text and not an item. */
const isRule = (line: string): boolean => /^(?:-{3,}|\*{3,}|_{3,}|=+)$/.test(line.replace(/[ \t]/g, ''))

interface Marker {
  /** The sign after the number, or the bullet. A different sign starts a different list. */
  sign: string
  number: number | null
  /** The column of the text. The other lines of the item start there. */
  indent: number
  text: string
}

function markerOf(line: string): Marker | null {
  const match = ITEM.exec(line)
  if (!match || isRule(line)) return null
  const [, lead = '', mark = '', digits, space = '', text = ''] = match
  if (!space && text) return null
  const gap = !text || space.length > 4 ? 1 : space.length
  return { sign: mark.slice(-1), number: digits === undefined ? null : Number(digits), indent: lead.length + mark.length + gap, text }
}

/** True for the start of a fence of code. A fence of ` has no ` after it on its line. */
const fenceOf = (line: string): RegExpExecArray | null => {
  const match = FENCE.exec(line)
  return match && !(match[2]?.startsWith('`') && match[3]?.includes('`')) ? match : null
}

/** True when a line ends the paragraph before it. */
function endsParagraph(line: string): boolean {
  const item = markerOf(line)
  // An item with no text, and a number that is not 1, are frequently a part of the text.
  return fenceOf(line) !== null || QUOTE.test(line) || HEADING.test(line) || isRule(line) || (item !== null && item.text !== '' && (item.number ?? 1) === 1)
}

const LINE: ProseRun = { text: '\n', marks: [] }

/** The text of a block, for a place that can hold only text: an item or a quote. */
function textOf(block: ProseBlock): ProseRun[] {
  switch (block.type) {
    case 'paragraph':
    case 'quote':
      return [...block.runs]
    case 'code':
      return block.text.split('\n').flatMap((text, i) => [...(i > 0 ? [LINE] : []), ...(text ? [{ text, marks: ['code'] as const }] : [])])
    default:
      return block.items.flatMap((item, i) => [
        ...(i > 0 ? [LINE] : []),
        { text: block.type === 'bullets' ? '\u2022 ' : `${(block.start ?? 1) + i}. `, marks: [] },
        ...item.runs,
        ...('list' in item && item.list ? [LINE, ...textOf(item.list)] : []),
      ])
  }
}

function join(blocks: readonly ProseBlock[]): ProseRun[] {
  return blocks.flatMap((block, i) => [...(i > 0 ? [LINE] : []), ...textOf(block)])
}

/** An item has one text and one list of the second level. The items of a deeper level go into the second level. */
function itemOf(lines: readonly string[], depth: number): ProseItem {
  const texts: ProseBlock[] = []
  const lists: ProseList[] = []
  for (const block of readBlocks(lines, depth)) {
    if (block.type === 'bullets' || block.type === 'numbers') lists.push(block)
    else texts.push(block)
  }
  const [first] = lists
  const runs = join(texts)
  if (!first) return { runs }
  const items = lists.flatMap((list) => list.items.flatMap((item) => [{ runs: item.runs }, ...(item.list?.items ?? [])]))
  const list: ProseSublist = first.start === undefined ? { type: first.type, items } : { type: first.type, start: first.start, items }
  return { runs, list }
}

function readBlocks(source: readonly string[], depth: number): ProseBlock[] {
  const blocks: ProseBlock[] = []
  const lines = source.map(openTabs)
  const at = (i: number): string => lines[i] ?? ''
  const more = (i: number): boolean => i < lines.length
  let i = 0
  while (more(i)) {
    const line = at(i)
    const fence = fenceOf(line)
    const item = depth < DEEPEST ? markerOf(line) : null
    if (isBlank(line)) i++
    else if (fence) {
      const [, lead = '', sign = ''] = fence
      const text: string[] = []
      for (i++; more(i); i++) {
        const end = FENCE.exec(at(i))
        if (end?.[2]?.startsWith(sign) && isBlank(end[3] ?? '')) break
        // The spaces before the fence are not a part of the code. The tabs of the code stay.
        text.push((source[i] ?? '').replace(new RegExp(`^ {0,${lead.length}}`), ''))
      }
      i++
      blocks.push({ type: 'code', text: text.join('\n') })
    } else if (depth < DEEPEST && QUOTE.test(line)) {
      const own: string[] = []
      for (; more(i); i++) {
        const mark = QUOTE.exec(at(i))
        if (mark) own.push(at(i).slice(mark[0].length))
        else if (isBlank(at(i)) || isBlank(own[own.length - 1] ?? '') || endsParagraph(at(i))) break
        else own.push(at(i))
      }
      blocks.push({ type: 'quote', runs: join(readBlocks(own, DEEPEST - 1)) })
    } else if (item) {
      const items: ProseItem[] = []
      let next: Marker | null = item
      while (next && next.sign === item.sign && (next.number === null) === (item.number === null)) {
        const { indent, text }: Marker = next
        const own = [text]
        let blank = false
        for (i++; more(i); i++) {
          const inside = at(i).slice(0, indent)
          if (isBlank(at(i))) own.push('')
          else if (isBlank(inside) && at(i).length > indent) own.push(at(i).slice(indent))
          else if (blank || endsParagraph(at(i)) || markerOf(at(i))) break
          else own.push(at(i))
          blank = isBlank(at(i))
        }
        items.push(itemOf(own, depth + 1))
        next = more(i) ? markerOf(at(i)) : null
      }
      const type = item.number === null ? 'bullets' : 'numbers'
      blocks.push(item.number === null || item.number === 1 ? { type, items } : { type, start: item.number, items })
    } else {
      const own = [line]
      for (i++; more(i) && !isRule(line) && !HEADING.test(line) && !isBlank(at(i)) && !endsParagraph(at(i)); i++) own.push(at(i))
      blocks.push({ type: 'paragraph', runs: readRuns(own.map((text) => trimGaps(text, 'start')).join('\n')) })
    }
  }
  return blocks
}

const hasText = (item: ProseItem): boolean => item.runs.length > 0 || (item.list?.items.some(hasText) ?? false)

/** The normal form of a list: no first number of 1, and no list of the second level with no text. */
function cleanList(list: ProseList): ProseList {
  const items = list.items.map((item): ProseItem => {
    const runs = runsOf(linesOf(item.runs))
    const sub = item.list && cleanList(item.list)
    return sub?.items.some(hasText) ? { runs, list: sub } : { runs }
  })
  return list.type === 'numbers' && list.start !== undefined && list.start !== 1 ? { type: 'numbers', start: list.start, items } : { type: list.type, items }
}

/** The normal form of a text: a block with no text goes away. The writer uses it, and the reader gives it. */
export function cleanBlocks(blocks: readonly ProseBlock[]): ProseBlock[] {
  return blocks.flatMap((block): ProseBlock[] => {
    if (block.type === 'code') return isBlank(block.text) ? [] : [{ type: 'code', text: block.text.replace(/\r\n?/g, '\n') }]
    if (block.type === 'paragraph' || block.type === 'quote') {
      const runs = runsOf(linesOf(block.runs))
      return runs.length > 0 ? [{ type: block.type, runs }] : []
    }
    const list = cleanList(block)
    return list.items.some(hasText) ? [list] : []
  })
}

/** Reads a saved text. The result can hold only the eight formats (prose/formats, prose/allowlist). */
export function parseProse(markdown: string): ProseBlock[] {
  return cleanBlocks(readBlocks(markdown.split(/\r\n?|\n/), 0))
}

let segmenter: Intl.Segmenter | undefined

/** The number of the characters that the reader sees: no marks and no line breaks (prose/count). */
export function proseLength(text: string | readonly ProseBlock[]): number {
  segmenter ??= new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  const blocks = typeof text === 'string' ? parseProse(text) : cleanBlocks(text)
  const count = (value: string): number => {
    const visible = value.replaceAll('\n', '')
    // For the usual letters, a character is one unit. Thus a long text is fast.
    return /^[\u0020-\u007e]*$/.test(visible) ? visible.length : Array.from((segmenter as Intl.Segmenter).segment(visible)).length
  }
  const ofRuns = (runs: readonly ProseRun[]): number => count(runs.map((run) => run.text).join(''))
  const ofItem = (item: ProseItem): number => ofRuns(item.runs) + (item.list?.items.reduce((sum, sub) => sum + ofRuns(sub.runs), 0) ?? 0)
  return blocks.reduce((sum, block) => sum + (block.type === 'code' ? count(block.text) : 'runs' in block ? ofRuns(block.runs) : block.items.reduce((all, item) => all + ofItem(item), 0)), 0)
}
