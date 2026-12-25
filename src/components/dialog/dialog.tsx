// The Dialog of the language (contract: ir/contracts/dialog.json). It stops the task to confirm an action that the user
// cannot undo. Base UI (the alert dialog) gives the behavior and the accessibility: the modal state, the focus trap, the
// inert page, the scroll lock, and Escape. The tokens and the geometry of the contract give the look (dialog.variants.ts,
// components.css). In a window less than 768 px wide, the same component is a modal bottom sheet. A drag down closes it.
import { AlertDialog } from '@base-ui/react/alert-dialog'
import { type MouseEvent, type ReactElement, type ReactNode, type Ref, useCallback, useId, useLayoutEffect, useRef, useState } from 'react'
import { DialogContent } from './dialog.content'
import { useReturnFocus } from './dialog.focus'
import { dialogContainer, dialogScrim, dialogViewport, type DialogVariant } from './dialog.variants'
import { useCloseDrag } from '../bottom-sheet/bottom-sheet.close'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { giveRef } from '@monorithm/react/lib/give-ref'
import { useBack } from '@monorithm/react/hooks/use-back'
import { media, useMediaQuery } from '@monorithm/react/hooks/use-media-query'
import { useMoment } from '@monorithm/react/hooks/use-moment'

export interface DialogProps {
  /** confirm: the confirm action is a primary button. destructive: an action that removes data (dialog/variant). */
  variant?: DialogVariant
  /** The name of the dialog: the action and the item, for example "Delete this product?" (dialog/title). */
  title: ReactNode
  /** The result of the action, for example "The file goes to the trash." (dialog/description). */
  description: ReactNode
  /** The label of the confirm action: the verb of the title, for example "Delete product". Never "OK" or "Yes" (dialog/action-name). */
  confirmLabel: ReactNode
  /** The label of the safe action: its result, for example "Cancel" or "Keep file" (dialog/safe-action). */
  cancelLabel: ReactNode
  /** Called at the confirm action, before the dialog closes (dialog/confirm-action). */
  onConfirm?: () => void
  /** The control that opens the dialog, for example a Button. With no trigger, use open and onOpenChange. */
  trigger?: ReactElement
  open?: boolean
  defaultOpen?: boolean
  /** Called at the open and at the close, with the new state. */
  onOpenChange?: (open: boolean) => void
  /** Disables the confirm action. Give the cause in confirmDisabledReason (dialog/disabled). */
  confirmDisabled?: boolean
  /** The cause of the disabled confirm action. The dialog shows it below the text. */
  confirmDisabledReason?: ReactNode
  /** The id of the container. The data attributes also go to the container. */
  id?: string
  /** The classes of the container. */
  className?: string
  /** One more description. It comes after the text of the dialog. */
  'aria-describedby'?: string
  /** The container. */
  ref?: Ref<HTMLDivElement>
}

/** The axes of the place that opened the dialog. The portal is in the body, thus it copies them (theme, density, motion, language, direction). */
type Axes = { 'data-theme'?: string; 'data-density'?: string; 'data-motion'?: string; lang?: string; dir?: string }

function axesOf(el: Element | null): Axes {
  if (!el) return {}
  const dir = el.closest('[dir]')?.getAttribute('dir')
  return {
    'data-theme': el.closest('[data-theme]')?.getAttribute('data-theme') ?? undefined,
    'data-density': el.closest('[data-density]')?.getAttribute('data-density') ?? undefined,
    'data-motion': el.closest('[data-motion]')?.getAttribute('data-motion') ?? undefined,
    lang: el.closest('[lang]')?.getAttribute('lang') ?? undefined,
    dir: dir === 'rtl' || dir === 'ltr' ? dir : undefined,
  }
}

export function Dialog({
  variant = 'confirm',
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  trigger,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  confirmDisabled,
  confirmDisabledReason,
  id,
  className,
  'aria-describedby': describedByProp,
  ref,
  // The data attributes go to the container.
  ...data
}: DialogProps) {
  const emit = useMoment('dialog')
  const [inner, setInner] = useState(defaultOpen)
  const controlled = openProp !== undefined
  const open = openProp ?? inner
  // dialog/phone: in a window less than 768 px wide, the dialog is a bottom sheet.
  const sheet = useMediaQuery(media.belowTablet)
  const titleId = useId()
  const descriptionId = useId()
  const [axes, setAxes] = useState<Axes>({})
  const triggerRef = useRef<HTMLButtonElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const safeRef = useRef<HTMLButtonElement>(null)
  const openRef = useRef(open)

  // dialog/moment: the moment open at the first frame of the entrance, the moment close at the first frame of the exit.
  const shown = useRef(false)
  const announce = useCallback(
    (next: boolean) => {
      if (shown.current === next) return
      shown.current = next
      emit(next ? 'open' : 'close')
    },
    [emit],
  )

  const setOpen = useCallback(
    (next: boolean) => {
      if (openRef.current === next) return
      openRef.current = next
      // The moment close comes before the change: the app can remove the dialog in the same render.
      if (!next) announce(false)
      if (!controlled) setInner(next)
      onOpenChange?.(next)
    },
    [announce, controlled, onOpenChange],
  )

  // dialog/phone-close: a drag down closes the sheet with no change. The moment close comes at the release.
  const surfaceRef = useRef<HTMLDivElement>(null)
  const scrimRef = useRef<HTMLDivElement>(null)
  const closing = useRef(false)
  const drag = useCloseDrag({
    open,
    sheet,
    surface: surfaceRef,
    scrim: scrimRef,
    onRelease: () => {
      closing.current = true
      announce(false)
    },
    onClose: () => setOpen(false),
    onStay: () => {
      closing.current = false
      shown.current = true
    },
  })
  const setSurface = useCallback(
    (el: HTMLDivElement | null) => {
      if (!el) return
      surfaceRef.current = el
      const takeBack = giveRef(ref, el)
      return () => {
        surfaceRef.current = null
        takeBack()
      }
    },
    [ref],
  )

  useLayoutEffect(() => {
    openRef.current = open
    if (!open) closing.current = false
    if (!closing.current) announce(open)
  })

  // dialog/return-focus, dialog/return-menu, and dialog/lost-origin.
  const { opener, finalFocus } = useReturnFocus(open, viewportRef, triggerRef)
  useLayoutEffect(() => {
    if (open) setAxes(axesOf(opener.current))
  }, [open, opener])

  // dialog/phone-close: Back closes the dialog with no change.
  useBack(open, () => setOpen(false))

  return (
    <AlertDialog.Root open={open} onOpenChange={(next) => setOpen(next)}>
      {trigger ? <AlertDialog.Trigger ref={triggerRef} render={trigger} /> : null}
      <AlertDialog.Portal {...axes}>
        <AlertDialog.Backdrop ref={scrimRef} data-part="scrim" className={dialogScrim} />
        <AlertDialog.Viewport
          ref={viewportRef}
          data-part="viewport"
          className={dialogViewport}
          onClick={(event: MouseEvent<HTMLDivElement>) => {
            // dialog/phone-close: on the phone form, a tap on the scrim closes the dialog with no change.
            if (event.target === event.currentTarget && sheet) setOpen(false)
          }}
        >
          <AlertDialog.Popup
            {...data}
            {...drag}
            ref={setSurface}
            // With no id from the app, the container keeps the id of Base UI: the trigger names it in aria-controls.
            {...(id === undefined ? null : { id })}
            data-mono="dialog"
            data-variant={variant}
            // dialog/role: a modal alert dialog. The title is its name, and the text is its description.
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={describedBy(descriptionId, describedByProp)}
            // dialog/initial-focus: the focus moves to the safe action, also after a touch.
            initialFocus={safeRef}
            finalFocus={finalFocus}
            className={cx(dialogContainer, className)}
          >
            <DialogContent
              variant={variant}
              title={title}
              description={description}
              confirmLabel={confirmLabel}
              cancelLabel={cancelLabel}
              confirmDisabled={confirmDisabled}
              confirmDisabledReason={confirmDisabledReason}
              titleId={titleId}
              descriptionId={descriptionId}
              safeRef={safeRef}
              onCancel={() => setOpen(false)}
              onConfirm={() => {
                onConfirm?.()
                setOpen(false)
              }}
            />
          </AlertDialog.Popup>
        </AlertDialog.Viewport>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
