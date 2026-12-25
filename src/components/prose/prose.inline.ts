// The reader of the marks in a line of Markdown: bold, italic, strikethrough, inline code, and line breaks. It obeys the
// rules of CommonMark for the marks, and of GitHub for the strikethrough. All other marks stay as text (prose/allowlist).
import { linesOf, MARKS, runsOf, trimGaps } from './prose.runs'
import type { ProseMark, ProseRun } from './prose.types'

/** A sequence of *, _, or ~ that can start or end a format. */
interface Sign {
  /** The place in the list of the tokens. */
  token: number
  char: string
  /** The number of the characters that are not used, and the number at the start. */
  count: number
  size: number
  opens: boolean
  closes: boolean
  before?: Sign
  after?: Sign
}

interface Token {
  text: string
  code?: boolean
  sign?: Sign
}

interface Format {
  mark: ProseMark
  from: number
  to: number
}

const isSpace = (c: string): boolean => c === '' || /\s/.test(c)
/** A punctuation mark for all the renderers. */
export const isPunctuation = (c: string): boolean => /[!-/:-@[-`{-~\p{P}]/u.test(c)
/** A symbol outside ASCII, for example an emoji. Only the later versions of CommonMark read it as a punctuation mark. */
export const isSymbol = (c: string): boolean => !isPunctuation(c) && /\p{S}/u.test(c)
const ESCAPED = /[!-/:-@[-`{-~]/
const NAMES: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' }
const ENTITY = /&(?:#(\d{1,7})|#[xX]([\da-fA-F]{1,6})|(amp|lt|gt|quot|apos|nbsp));/y
const PLAIN = /[^\\`&\n*_~]+/y

/** The character of a number. A number that is not a character gives the replacement character. */
function characterOf(code: number): string {
  return code === 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff) ? '\ufffd' : String.fromCodePoint(code)
}

/** The character before a place, and the character at a place. Some characters have two units. */
const charBefore = (text: string, at: number): string => (at === 0 ? '' : ([...text.slice(Math.max(0, at - 2), at)].pop() ?? ''))
const charAt = (text: string, at: number): string => (at >= text.length ? '' : String.fromCodePoint(text.codePointAt(at) as number))

/** Finds the end of a code run: the next sequence of ` with the same length. The places are known, thus the search is fast. */
function codeEnds(source: string): (size: number, from: number) => number {
  const places = new Map<number, { at: number[]; next: number }>()
  for (const match of source.matchAll(/`+/g)) {
    const place = places.get(match[0].length)
    if (place) place.at.push(match.index)
    else places.set(match[0].length, { at: [match.index], next: 0 })
  }
  return (size, from) => {
    const place = places.get(size)
    if (!place) return -1
    // The reader goes from the start to the end. Thus a place before it has no use again.
    while ((place.at[place.next] ?? from) < from) place.next++
    return place.at[place.next] ?? -1
  }
}

function tokensOf(source: string, symbols: boolean): { tokens: Token[]; signs: Sign[] } {
  const isMark = (c: string): boolean => isPunctuation(c) || (symbols && isSymbol(c))
  const tokens: Token[] = []
  const signs: Sign[] = []
  const codeEnd = codeEnds(source)
  let text = ''
  const flush = () => {
    if (text) tokens.push({ text })
    text = ''
  }
  let i = 0
  while (i < source.length) {
    PLAIN.lastIndex = i
    const plain = PLAIN.exec(source)
    if (plain) {
      text += plain[0]
      i = PLAIN.lastIndex
      continue
    }
    const c = source[i] as string
    if (c === '\\' && ESCAPED.test(source[i + 1] ?? '')) {
      text += source[i + 1]
      i += 2
    } else if (c === '\n' || (c === '\\' && source[i + 1] === '\n')) {
      // A backslash or two spaces at the end of a line: a line break. If not, the line continues.
      const hard = c === '\\' || text.endsWith('  ')
      text = trimGaps(text, 'end') + (hard ? '\n' : ' ')
      i += c === '\\' ? 2 : 1
      while (source[i] === ' ' || source[i] === '\t') i++
    } else if (c === '&') {
      ENTITY.lastIndex = i
      const entity = ENTITY.exec(source)
      if (entity) text += entity[3] ? NAMES[entity[3]] : characterOf(Number.parseInt((entity[1] ?? entity[2]) as string, entity[1] ? 10 : 16))
      else text += c
      i = entity ? ENTITY.lastIndex : i + 1
    } else if (c === '\\') {
      text += c
      i++
    } else {
      let end = i
      while (source[end] === c) end++
      const size = end - i
      const close = c === '`' ? codeEnd(size, end) : -1
      if (close >= 0) {
        const code = source.slice(end, close).replaceAll('\n', ' ')
        flush()
        // One space at the two ends is a part of the marks. It separates a ` at the end of the code from the marks.
        tokens.push({ text: code.startsWith(' ') && code.endsWith(' ') && /[^ ]/.test(code) ? code.slice(1, -1) : code, code: true })
        i = close + size
        continue
      }
      const before = charBefore(source, i)
      const after = charAt(source, end)
      const left = !isSpace(after) && (!isMark(after) || isSpace(before) || isMark(before))
      const right = !isSpace(before) && (!isMark(before) || isSpace(after) || isMark(after))
      if (c === '`' || (c === '~' && size !== 2) || (!left && !right)) text += source.slice(i, end)
      else {
        flush()
        const sign: Sign = {
          token: tokens.length,
          char: c,
          count: size,
          size,
          // The character _ is also a part of a word: snake_case has no format.
          opens: left && (c !== '_' || !right || isMark(before)),
          closes: right && (c !== '_' || !left || isMark(after)),
          before: signs[signs.length - 1],
        }
        if (sign.before) sign.before.after = sign
        signs.push(sign)
        tokens.push({ text: source.slice(i, end), sign })
      }
      i = end
    }
  }
  flush()
  return { tokens, signs }
}

function remove(sign: Sign): void {
  if (sign.before) sign.before.after = sign.after
  if (sign.after) sign.after.before = sign.before
}

/** Finds the two ends of each format: the procedure "process emphasis" of CommonMark. */
function formatsOf(signs: readonly Sign[]): Format[] {
  const formats: Format[] = []
  // The place where the search for a start stops. Thus the time of the search does not increase with the square of the text.
  const bottoms = new Map<string, Sign | undefined>()
  let close: Sign | undefined = signs[0]
  while (close) {
    if (!close.closes) {
      close = close.after
      continue
    }
    const key = `${close.char}${close.opens}${close.size % 3}`
    const bottom = bottoms.get(key)
    let open: Sign | undefined = close.before
    while (open && open !== bottom) {
      const three = (close.opens || open.closes) && close.size % 3 !== 0 && (open.size + close.size) % 3 === 0
      if (open.char === close.char && open.opens && !three) break
      open = open.before
    }
    const current: Sign = close
    if (!open || open === bottom) {
      bottoms.set(key, current.before)
      close = current.after
      if (!current.opens) remove(current)
      continue
    }
    const used = open.count >= 2 && current.count >= 2 ? 2 : 1
    formats.push({ mark: current.char === '~' ? 'strike' : used === 2 ? 'bold' : 'italic', from: open.token, to: current.token })
    open.count -= used
    current.count -= used
    open.after = current
    current.before = open
    if (open.count === 0) remove(open)
    if (current.count === 0) {
      close = current.after
      remove(current)
    }
  }
  return formats
}

/** The runs of a text of Markdown, in the normal form. With symbols false, it reads a symbol as a letter. */
export function readRuns(source: string, symbols = true): ProseRun[] {
  const { tokens, signs } = tokensOf(source, symbols)
  const starts = new Map<number, ProseMark[]>()
  const ends = new Map<number, ProseMark[]>()
  const add = (map: Map<number, ProseMark[]>, at: number, mark: ProseMark) => void (map.get(at)?.push(mark) ?? map.set(at, [mark]))
  for (const { mark, from, to } of formatsOf(signs)) {
    add(starts, from, mark)
    add(ends, to, mark)
  }
  const depth: Record<ProseMark, number> = { bold: 0, italic: 0, strike: 0, code: 0 }
  const runs: ProseRun[] = []
  tokens.forEach((token, at) => {
    // A mark ends before the token of its end, and it starts after the token of its start.
    for (const mark of ends.get(at) ?? []) depth[mark]--
    const text = token.sign ? token.sign.char.repeat(token.sign.count) : token.text
    if (text) runs.push({ text, marks: token.code ? ['code'] : MARKS.filter((mark) => depth[mark] > 0) })
    for (const mark of starts.get(at) ?? []) depth[mark]++
  })
  return runsOf(linesOf(runs))
}
