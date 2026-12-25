// A paste of a file (contract: ir/contracts/file-upload.json, file-upload/add). A page can have more than one upload, and a
// paste is for one of them. Thus one listener selects the upload.
import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react'

export interface PasteTarget {
  /** True when the upload has space, and it can use the type of one file or more. */
  canUse: (files: File[]) => boolean
  add: (files: File[]) => void
}

const EDITABLE = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])'
const DIALOG = '[role="dialog"], [role="alertdialog"], dialog'
/** The content of the page while a modal dialog is open. */
const HIDDEN = '[inert], [aria-hidden="true"]'
/** A dialog does not hide the group, because the group has the texts for assistive technology. It hides the controls. */
const isHidden = (group: HTMLElement): boolean => (group.querySelector('button') ?? group).closest(HIDDEN) !== null

/** The uploads of the page. A disabled upload is not here. */
const uploads = new Map<HTMLElement, () => PasteTarget>()

function onPaste(event: ClipboardEvent): void {
  const files = [...(event.clipboardData?.files ?? [])]
  // The element with the focus. The target of the event is a different one in some browsers: the start of the selected text.
  const origin = document.activeElement
  if (event.defaultPrevented || !files.length || origin?.closest(EDITABLE)) return
  // An upload behind an open dialog does not get the file.
  const dialog = origin?.closest(DIALOG)
  const groups = [...uploads.keys()]
    .filter((group) => (dialog ? dialog.contains(group) : !isHidden(group)))
    .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
  // The upload that has the focus, or the first one that can use the file. If there is none, the first one tells the problem.
  const group = groups.find((g) => g.contains(origin)) ?? groups.find((g) => uploads.get(g)?.().canUse(files)) ?? groups[0]
  if (!group) return
  event.preventDefault()
  uploads.get(group)?.().add(files)
}

/** Gives the files of a paste on the page to this upload, if it is the correct one. */
export function usePaste(ref: RefObject<HTMLElement | null>, disabled: boolean, target: PasteTarget): void {
  const latest = useRef(target)
  useLayoutEffect(() => {
    latest.current = target
  })
  useEffect(() => {
    const group = ref.current
    if (disabled || !group) return
    uploads.set(group, () => latest.current)
    document.addEventListener('paste', onPaste)
    return () => {
      uploads.delete(group)
      if (!uploads.size) document.removeEventListener('paste', onPaste)
    }
  }, [ref, disabled])
}
