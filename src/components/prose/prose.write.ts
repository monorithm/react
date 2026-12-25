// The writer of a text (contract: ir/contracts/prose.json). It changes the model of the eight formats to Markdown. A
// character of the text that looks like a mark gets a backslash. Thus each renderer of Markdown shows it as text, and no
// renderer finds HTML, a link, an image, a heading, or a table in it (prose/clean).
import { isPunctuation, isSymbol, readRuns } from './prose.inline'
import { cleanBlocks, parseProse } from './prose.read'
import { linesOf, MARKS } from './prose.runs'
import type { ProseBlock, ProseItem, ProseList, ProseMark, ProseRun } from './prose.types'

const escapeText = (text: string): string =>
  text
    .replace(/[\\`*~[]/g, '\\$&')
    // In a word, for example snake_case, this character is not a mark.
    .replace(/(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu, '\\_')
    .replace(/<(?=[a-z/!?])/gi, '\\<')
    .replace(/&(?=#?\w+;)/g, '\\&')
    // Some renderers make a link of each address. The backslash prevents it, because a link is not one of the formats.
    .replace(/(https?|ftp)(?=:\/\/)/gi, '$1\\')
    .replace(/www(?=\.)/gi, '$&\\')
    .replace(/(?<=[\w.+-])@(?=[\w-])/g, '\\@')

/** A line that starts as a list, a heading, a quote, a table, or a rule gets a backslash. */
function escapeStart(line: string): string {
  if (/^(?:[-+](?:[ \t]|$)|#{1,6}(?:[ \t]|$)|>|\|)/.test(line) || (/^[|:\-=][|:\-= \t]*$/.test(line) && /[-=]/.test(line))) return `\\${line}`
  return line.replace(/^(\d{1,9})([.)])(?=[ \t]|$)/, '$1\\$2')
}

/** Inline code. The marks have more ` than the code, and a space separates them from a ` at the end of the code. */
function writeCode(text: string): string {
  const sizes = new Set((text.match(/`+/g) ?? []).map((run) => run.length))
  let size = 1
  while (sizes.has(size)) size++
  const mark = '`'.repeat(size)
  const gap = text.startsWith('`') || text.endsWith('`') || (text.startsWith(' ') && text.endsWith(' ') && /[^ ]/.test(text)) ? ' ' : ''
  return `${mark}${gap}${text}${gap}${mark}`
}

const isGap = (c: string): boolean => /\s/.test(c)
const isLetter = (c: string): boolean => !isGap(c) && !isPunctuation(c)
const never = (): boolean => false

/** The text of a run, with its first or its last character as a number, for example &#97;. CommonMark reads it as a sign. */
function writeText(text: string, first: (c: string) => boolean, last: (c: string) => boolean): string {
  const letters = [...text]
  const from = first(letters[0] ?? '') ? 1 : 0
  const to = letters.length > from && last(letters[letters.length - 1] ?? '') ? letters.length - 1 : letters.length
  const numbers = (part: readonly string[]): string => part.map((c) => `&#${c.codePointAt(0)};`).join('')
  return numbers(letters.slice(0, from)) + escapeText(letters.slice(from, to).join('')) + numbers(letters.slice(to))
}

/** Writes one line. The strict form has no line that a reader of CommonMark can read in a different way. */
function writeLine(line: readonly ProseRun[], strict: boolean): string {
  const signs: Record<ProseMark, string> = { bold: '**', italic: strict ? '_' : '*', strike: '~~', code: '`' }
  const marksAt = (i: number): readonly ProseMark[] => (line[i]?.marks.includes('code') ? [] : (line[i]?.marks ?? []))
  /** The number of the runs, from this one, that have the mark. */
  const reach = (mark: ProseMark, i: number): number => {
    let to = i
    while (marksAt(to).includes(mark)) to++
    return to - i
  }
  const open: ProseMark[] = []
  // The marks between two runs: first the marks that end, then the marks that start.
  const changes = Array.from({ length: line.length + 1 }, (_, i) => {
    const need = marksAt(i)
    const keep = open.findIndex((mark) => !need.includes(mark))
    const ends = keep < 0 ? [] : open.splice(keep).reverse()
    // The mark that ends last starts first.
    const starts = MARKS.filter((mark) => need.includes(mark) && !open.includes(mark)).sort((a, b) => reach(b, i) - reach(a, i))
    open.push(...starts)
    return { ends: ends.map((mark) => signs[mark]).join(''), starts: starts.map((mark) => signs[mark]).join('') }
  })
  const textAt = (i: number): string => {
    const run = line[i]
    if (!run) return ''
    if (run.marks.includes('code')) return writeCode(run.text)
    if (!strict) return escapeText(run.text)
    const [before, after] = [changes[i], changes[i + 1]]
    // A mark that starts cannot be before a space, and a mark that ends cannot be after a space. A letter at the outer
    // side of a mark can hide it.
    return writeText(run.text, before?.starts ? isGap : before?.ends ? isLetter : never, after?.ends ? isGap : after?.starts ? isLetter : never)
  }
  return changes.map(({ ends, starts }, i) => ends + starts + textAt(i)).join('')
}

const sameRuns = (a: readonly ProseRun[], b: readonly ProseRun[]): boolean =>
  a.length === b.length && a.every((run, i) => run.text === b[i]?.text && run.marks.join() === b[i]?.marks.join())

/** True when each version of CommonMark reads the line as these runs. */
const reads = (line: string, runs: readonly ProseRun[]): boolean => sameRuns(readRuns(line), runs) && (![...line].some(isSymbol) || sameRuns(readRuns(line, false), runs))

/**
 * The text of a block. The usual form has the marks that people know. CommonMark cannot read it in some places, for example
 * when bold text ends with a quotation mark and a letter comes next. Then the strict form replaces the usual form.
 */
function writeRuns(runs: readonly ProseRun[]): string {
  return linesOf(runs)
    .map((line) => {
      const usual = writeLine(line, false)
      return escapeStart(reads(usual, line) ? usual : writeLine(line, true))
    })
    .join('\\\n')
}

/** The largest number of an item in CommonMark has nine digits. */
const LAST_NUMBER = 999_999_999

function writeList(list: ProseList, second: boolean): string {
  const start = Math.min(list.start ?? 1, LAST_NUMBER - list.items.length)
  const writeItem = (item: ProseItem, i: number): string => {
    // Two lists with no block between them have different signs. If not, they become one list.
    const sign = list.type === 'bullets' ? (second ? '*' : '-') : `${start + i}${second ? ')' : '.'}`
    const lines = writeRuns(item.runs).split('\n')
    if (item.list) {
      // After a text, an item with no text or with a different first number is a part of that text. An empty line separates them.
      if (item.runs.length > 0 && ((item.list.start ?? 1) !== 1 || item.list.items[0]?.runs.length === 0)) lines.push('')
      lines.push(...writeList(item.list, false).split('\n'))
    }
    const indent = ' '.repeat(sign.length + 1)
    return lines.map((line, n) => (n === 0 ? line ? `${sign} ${line}` : sign : line && indent + line)).join('\n')
  }
  return list.items.map(writeItem).join('\n')
}

function writeBlock(block: ProseBlock, second: boolean): string {
  switch (block.type) {
    case 'paragraph':
      return writeRuns(block.runs)
    case 'quote':
      return writeRuns(block.runs).replace(/^/gm, '> ')
    case 'code': {
      const longest = (block.text.match(/`+/g) ?? []).reduce((most, run) => Math.max(most, run.length), 2)
      const fence = '`'.repeat(longest + 1)
      return `${fence}\n${block.text}\n${fence}`
    }
    default:
      return writeList(block, second)
  }
}

/** Writes a text as Markdown (prose/markdown). An empty paragraph has no form in Markdown, thus it goes away. */
export function writeProse(blocks: readonly ProseBlock[]): string {
  let type = ''
  let second = false
  return cleanBlocks(blocks)
    .map((block) => {
      second = block.type === type && !second
      type = block.type
      return writeBlock(block, second)
    })
    .join('\n\n')
}

/**
 * Keeps only the eight formats of a text of Markdown (prose/clean). Use it on the server before you save the text of a
 * user, because a request can come from a program and not from the editor.
 */
export const cleanProse = (markdown: string): string => writeProse(parseProse(markdown))
