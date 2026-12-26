// The Document viewer of the language (contract: ir/contracts/document-viewer.json): the pages of one file, with zoom. The
// app gives the pages as images or as rendered elements, and it does the download and the share. Base UI (the dialog) gives
// the modal state, the focus, the scroll lock, and Escape.
import { Dialog } from '@base-ui/react/dialog'
import { type ReactElement, type Ref, useLayoutEffect, useRef, useState } from 'react'
import { useReturnFocus } from '../dialog/dialog.focus'
import { dialogScrim } from '../dialog/dialog.variants'
import { useBack } from '../gallery/gallery.back'
import { axesOf, type MenuAxes, NO_AXES } from '../menu/menu.axes'
import { ViewerContent } from './document-viewer.content'
import type { DocumentViewerPage } from './document-viewer.page'
import { type DocumentViewerMessages, ENGLISH } from './document-viewer.messages'
import { place, viewer } from './document-viewer.variants'
import { cx } from '@monorithm/react/lib/cx'
import { TriggerElement } from '@monorithm/react/lib/trigger-element'
import { withMessages } from '@monorithm/react/lib/with-messages'
import { useMoment } from '@monorithm/react/hooks/use-moment'

export interface DocumentViewerProps {
  /** The file name with its extension, for example "yearly-statement-2026.pdf". It is the title (document-viewer/role). */
  name: string
  /** The pages, as images or as rendered elements. With no pages, the viewer shows that the document loads. */
  pages?: readonly DocumentViewerPage[]
  /** The app cannot get the document (document-viewer/failed). */
  failed?: boolean
  /** Called at Try again of a document that cannot load. A page that cannot load does its own second attempt. */
  onRetry?: () => void
  /** Gets the file: the action Download, in a window 768 px wide or more (document-viewer/save). */
  onDownload?: () => void
  /** Opens the share sheet: the action Share, in a narrower window. */
  onShare?: () => void
  /** The control that opens the viewer, for example a Button. With no trigger, use open and onOpenChange. */
  trigger?: ReactElement
  open?: boolean
  defaultOpen?: boolean
  /** Called at the open and at the close, with the new state. */
  onOpenChange?: (open: boolean) => void
  /** The locale of the digits. The default is the locale of the runtime. */
  locale?: Intl.LocalesArgument
  /** The texts in the language of the user. The default is English. */
  messages?: Partial<DocumentViewerMessages>
  id?: string
  className?: string
  'aria-describedby'?: string
  /** The viewer, while it is open. The data attributes also go to it. */
  ref?: Ref<HTMLDivElement>
}

export function DocumentViewer({
  name,
  pages,
  failed,
  onRetry,
  onDownload,
  onShare,
  trigger,
  open: given,
  defaultOpen = false,
  onOpenChange,
  locale,
  messages,
  id,
  className,
  'aria-describedby': description,
  ref,
  ...data
}: DocumentViewerProps) {
  const emit = useMoment('document-viewer')
  const [inner, setInner] = useState(defaultOpen)
  const open = given ?? inner
  const [axes, setAxes] = useState<MenuAxes>(NO_AXES)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const placeRef = useRef<HTMLDivElement>(null)
  const areaRef = useRef<HTMLDivElement>(null)

  // document-viewer/moment: one moment for each change.
  const isOpen = useRef(open)
  /** The state of the last render. */
  const shown = useRef<boolean | null>(null)
  const told = useRef(false)
  const tell = (next: boolean) => {
    if (told.current === next) return
    told.current = next
    emit(next ? 'open' : 'close')
  }
  const change = (next: boolean) => {
    // Escape comes from Base UI and from the browser (useBack). Only the first one counts.
    if (isOpen.current === next) return
    isOpen.current = next
    // The moment close comes before the change: the app can remove the viewer in the same render.
    if (!next) tell(false)
    if (given === undefined) setInner(next)
    onOpenChange?.(next)
    // The app can keep the viewer open, with no new render. The next close must then call the app again.
    setTimeout(() => {
      isOpen.current = shown.current === true
    })
  }
  const close = () => change(false)
  useLayoutEffect(() => {
    isOpen.current = open
    // A new render of a viewer that stays open is not a new open.
    if (shown.current !== open) tell(open)
    shown.current = open
  })

  useBack(open, close)
  const { opener, finalFocus } = useReturnFocus(open, placeRef, triggerRef)
  // The portal is in the body, thus it gets the theme, the density, the motion, and the direction of the control.
  useLayoutEffect(() => {
    if (open) setAxes(axesOf(opener.current ?? document.documentElement))
  }, [open, opener])

  return (
    <Dialog.Root open={open} onOpenChange={change}>
      {trigger ? <Dialog.Trigger ref={triggerRef} render={<TriggerElement element={trigger} />} /> : null}
      <Dialog.Portal data-theme={axes.theme} data-density={axes.density} data-motion={axes.motion} lang={axes.lang} dir={axes.dir}>
        <Dialog.Backdrop data-part="scrim" className={dialogScrim} />
        <Dialog.Viewport ref={placeRef} className={place}>
          <Dialog.Popup
            {...data}
            ref={ref}
            id={id}
            data-mono="document-viewer"
            aria-modal="true"
            aria-describedby={description}
            initialFocus={areaRef}
            finalFocus={finalFocus}
            className={cx(viewer, className)}
          >
            <ViewerContent
              name={name}
              pages={pages}
              failed={failed}
              onRetry={onRetry}
              onDownload={onDownload}
              onShare={onShare}
              onClose={close}
              messages={withMessages(ENGLISH, messages)}
              locale={locale}
              areaRef={areaRef}
            />
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
