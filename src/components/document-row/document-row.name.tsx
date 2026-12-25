// A file name that the layout cuts in the middle (contract: ir/contracts/document-row.json, document-row/name-cut). The
// document viewer and the file upload use it too.
import type { ClipboardEvent, ReactNode } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { splitFileName } from './document-row.format'
import { nameCut, nameExtension, nameKept, nameLine, nameStart, nameWhole, scaleBox, scaleContent, scaleQuery } from './document-row.variants'

/**
 * document-row/name-cut: a copy of the name gives the full name. The parts of the name are boxes, and the browser puts a line
 * break between two boxes. Three clicks select only one box.
 */
function onCopy(event: ClipboardEvent<HTMLElement>, name: string) {
  const line = event.currentTarget
  const selection = line.ownerDocument.getSelection()
  if (!selection?.rangeCount) return
  const range = selection.getRangeAt(0)
  const { startContainer, endContainer, endOffset } = range
  if (!line.contains(startContainer)) return
  // Some letters of one box have no line break: the copy is the letters.
  if (startContainer === endContainer && range.toString() !== startContainer.textContent) return
  // Three clicks can end at the start of the next element. If there is text after the name, the copy has more than the name.
  const after = line.ownerDocument.createRange()
  after.setStartAfter(line)
  after.setEnd(endContainer, endOffset)
  if (after.toString()) return
  event.clipboardData.setData('text/plain', name)
  event.preventDefault()
}

/** document-row/size: in this box, the variant @min-[9999px]: is for a text of the user that is larger than 130 %. */
export function TextScale({ children, className, contentClass, ...rest }: { children: ReactNode; className?: string; contentClass?: string; role?: 'status'; 'aria-atomic'?: true; 'data-part'?: string }) {
  return (
    <span {...rest} className={cx(scaleBox, className)}>
      <span className={scaleQuery}>
        <span className={cx(scaleContent, contentClass)}>{children}</span>
      </span>
    </span>
  )
}

/** The name. Its parent is a TextScale: with a larger text, the name wraps. */
export function FileName({ name, className }: { name: string; className?: string }) {
  const { start, kept, extension, canCut } = splitFileName(name)
  return (
    // The title shows the full name when the pointer is on it. Assistive technology reads the text with no cut.
    <span data-part="name" dir="auto" title={name} onCopy={(event) => onCopy(event, name)} className={cx(nameLine, className)}>
      <span className="sr-only">{name}</span>
      <span aria-hidden="true" data-text={canCut ? start : undefined} className={canCut ? nameStart : nameWhole}>
        {canCut ? <span className={nameCut}>{start}</span> : start}
      </span>
      {kept ? (
        <span aria-hidden="true" className={nameKept}>
          {kept}
        </span>
      ) : null}
      {extension ? (
        <span aria-hidden="true" className={nameExtension}>
          {extension}
        </span>
      ) : null}
    </span>
  )
}
