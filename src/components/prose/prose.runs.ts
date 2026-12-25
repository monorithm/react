// The normal form of a text. The reader and the writer of Markdown share it. Thus a text has the same runs before it is
// saved and after it is read (prose/markdown).
import type { ProseMark, ProseRun } from './prose.types'

/** The marks that can be together, in one sequence. Inline code is alone (prose/inline-code). */
export const MARKS = ['bold', 'italic', 'strike'] as const
const CODE = ['code'] as const

const both = (a: readonly ProseMark[], b: readonly ProseMark[]): readonly ProseMark[] => a.filter((mark) => b.includes(mark))

/** Adds a text at the end of the runs. A text with the marks of the last run goes into that run. */
function addRun(runs: ProseRun[], text: string, marks: readonly ProseMark[]): void {
  if (!text) return
  const last = runs[runs.length - 1]
  if (last && last.marks.length === marks.length && both(last.marks, marks).length === marks.length) runs[runs.length - 1] = { text: last.text + text, marks: last.marks }
  else runs.push({ text, marks })
}

const SPACE = /\s/
const isGap = (c: string | undefined): boolean => c === ' ' || c === '\t'

/** The text with no spaces and no tabs at its start or at its end. Other white space stays, for example a no-break space. */
export function trimGaps(text: string, side: 'start' | 'end'): string {
  let from = 0
  let to = text.length
  if (side === 'start') while (isGap(text[from])) from++
  else while (isGap(text[to - 1])) to--
  return text.slice(from, to)
}

/** The white space at the start, the text, and the white space at the end. */
function partsOf(text: string): [string, string, string] {
  let from = 0
  let to = text.length
  while (from < to && SPACE.test(text[from] as string)) from++
  while (to > from && SPACE.test(text[to - 1] as string)) to--
  return [text.slice(0, from), text.slice(from, to), text.slice(to)]
}

/**
 * One line in the normal form. Markdown and HTML do not keep the spaces at the two ends of a line. White space between two
 * texts has only the marks that the two texts have, because a mark of Markdown cannot start or end at a space.
 */
function cleanLine(line: readonly ProseRun[]): ProseRun[] {
  const out: ProseRun[] = []
  let gap = ''
  let common: readonly ProseMark[] = []
  for (const { text, marks } of line) {
    const code = marks.includes('code')
    const own = code ? [] : MARKS.filter((mark) => marks.includes(mark))
    const [lead, body, tail] = code ? ['', text, ''] : partsOf(text)
    gap += lead
    common = both(common, own)
    if (!body) continue
    addRun(out, out.length > 0 ? gap : trimGaps(gap, 'start'), common)
    addRun(out, body, code ? CODE : own)
    gap = tail
    common = own
  }
  addRun(out, trimGaps(out.length > 0 ? gap : trimGaps(gap, 'start'), 'end'), [])
  return out
}

/** The lines of a text in the normal form, with no empty line at the start or at the end. */
export function linesOf(runs: readonly ProseRun[]): ProseRun[][] {
  const lines: ProseRun[][] = [[]]
  for (const { text, marks } of runs) {
    text.split('\n').forEach((part, i) => {
      if (i > 0) lines.push([])
      if (part) lines[lines.length - 1]?.push({ text: part, marks })
    })
  }
  const clean = lines.map(cleanLine)
  const from = clean.findIndex((line) => line.length > 0)
  return from < 0 ? [] : clean.slice(from, clean.findLastIndex((line) => line.length > 0) + 1)
}

/** One text from its lines. A line break has no marks. */
export function runsOf(lines: readonly (readonly ProseRun[])[]): ProseRun[] {
  const out: ProseRun[] = []
  lines.forEach((line, i) => {
    if (i > 0) addRun(out, '\n', [])
    for (const run of line) addRun(out, run.text, run.marks)
  })
  return out
}
