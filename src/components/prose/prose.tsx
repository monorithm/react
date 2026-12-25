// The formatted text of the language for readers (contract: ir/contracts/prose.json). It shows the saved Markdown of a
// user with the eight safe formats, or it gives the same look to the elements of the app.
import { type CSSProperties, type ReactNode, type Ref, useMemo } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { ProseCode } from './prose.code'
import { parseProse } from './prose.read'
import type { ProseBlock, ProseList, ProseRun, ProseSublist } from './prose.types'
import { numberSpace, prose } from './prose.variants'

interface ProseBase {
  /** The name of a code block that scrolls, for assistive technology. The default is "Code". */
  codeLabel?: string
  id?: string
  className?: string
  'aria-describedby'?: string
  ref?: Ref<HTMLDivElement>
}

export type ProseProps = ProseBase &
  (
    | {
        /** The saved text of a user. Prose reads only the eight formats. All other marks show as text (prose/allowlist). */
        markdown: string
        children?: never
      }
    | {
        /**
         * A text of the app: p, ul, ol, li, blockquote, pre, code, strong, em, and s. Do not use it for the text of a user.
         * When a list starts at 10 or more, give its ol the space for the numbers: the property --prose-number-space with the
         * number of digits and one more, for example "4ch" for 100 (prose/list).
         */
        children: ReactNode
        markdown?: never
      }
  )

// The rest has the attributes data-* and aria-describedby of the app.
export function Prose({ markdown, children, codeLabel = 'Code', className, ...rest }: ProseProps) {
  const blocks = useMemo(() => (markdown === undefined ? null : parseProse(markdown)), [markdown])
  return (
    <div {...rest} data-mono="prose" className={cx(prose, className)}>
      {/* A text has no keys: the place of a block is its key. */}
      {blocks ? blocks.map((block, i) => <Block key={i} block={block} codeLabel={codeLabel} />) : children}
    </div>
  )
}

/** prose/direction: each block takes the direction of its own text, because the text of a user can be in each language. */
function Block({ block, codeLabel }: { block: ProseBlock; codeLabel: string }) {
  switch (block.type) {
    case 'paragraph':
      return (
        <p dir="auto">
          <Text runs={block.runs} />
        </p>
      )
    case 'quote':
      return (
        <blockquote dir="auto">
          <Text runs={block.runs} />
        </blockquote>
      )
    case 'code':
      return <ProseCode text={block.text} label={codeLabel} />
    default:
      return <List list={block} dir="auto" />
  }
}

function List({ list, dir }: { list: ProseList | ProseSublist; dir?: 'auto' }) {
  const items = list.items.map((item, i) => (
    <li key={i}>
      <Text runs={item.runs} />
      {'list' in item && item.list ? <List list={item.list} /> : null}
    </li>
  ))
  if (list.type === 'bullets') return <ul dir={dir}>{items}</ul>
  const space = numberSpace(list.start ?? 1, items.length)
  return (
    <ol dir={dir} start={list.start} style={space ? ({ '--prose-number-space': space } as CSSProperties) : undefined}>
      {items}
    </ol>
  )
}

/** The elements of the text formats, from the outer one to the inner one (prose/formats). */
const ELEMENTS = [
  ['strike', 's'],
  ['italic', 'em'],
  ['bold', 'strong'],
  ['code', 'code'],
] as const

function Text({ runs }: { runs: readonly ProseRun[] }) {
  return runs.map(({ text, marks }, i) => {
    const lines = text.split('\n').flatMap((line, n) => (n === 0 ? [line] : [<br key={n} />, line]))
    return <Marked key={i} marks={marks} content={lines} />
  })
}

function Marked({ marks, content }: { marks: ProseRun['marks']; content: ReactNode }) {
  return ELEMENTS.reduce<ReactNode>((inner, [mark, Element]) => (marks.includes(mark) ? <Element>{inner}</Element> : inner), content)
}
