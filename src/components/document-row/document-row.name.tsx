// A file name that the layout cuts in the middle (contract: ir/contracts/document-row.json, document-row/name-cut). The
// document viewer and the file upload use it too.
import { cx } from '@monorithm/react/lib/cx'
import { splitFileName } from './document-row.format'
import { nameEnd, nameLine, nameStart } from './document-row.variants'

export function FileName({ name, className }: { name: string; className?: string }) {
  const [start, end] = splitFileName(name)
  return (
    // The title shows the full name when the pointer is on it. Assistive technology reads the text with no cut.
    <span data-part="name" dir="auto" title={name} className={cx(nameLine, className)}>
      <span className="sr-only">{name}</span>
      {start ? (
        <span aria-hidden="true" className={nameStart}>
          {start}
        </span>
      ) : null}
      <span aria-hidden="true" className={nameEnd}>
        {end}
      </span>
    </span>
  )
}
