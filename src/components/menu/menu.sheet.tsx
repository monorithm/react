// The action sheet of the Menu (contract: ir/contracts/menu.json): on a phone, the menu opens as a modal panel at the
// bottom edge, with the same items (menu/action-sheet, menu/action-sheet-items). Base UI Dialog gives the modal
// dialog, the focus trap, Escape, the press on the scrim, and the return of the focus to the trigger
// (menu/action-sheet-role, menu/action-sheet-close). A drag down closes the sheet, as it closes a Bottom sheet.
import { Dialog } from '@base-ui/react/dialog'
import { Fragment, type RefObject, useId, useLayoutEffect, useRef, useState } from 'react'
import { useBack } from '@monorithm/react/hooks/use-back'
import type { Moment } from '@monorithm/react/lib/moments'
import { useCloseDrag } from '../bottom-sheet/bottom-sheet.close'
import { axesOf, NO_AXES } from './menu.axes'
import { actionOf, entriesOf, isChoice, type MenuChoiceGroup, type MenuEntry, type MenuGroup, type MenuItem, MenuItemContent, MenuItemReason } from './menu.item'
import type { menuTriggerProps } from './menu.trigger'
import { menuGroupLabel, menuItem, sheetClose, sheetHandle, sheetList, sheetPopup, sheetScrim, sheetSeparator } from './menu.variants'

export interface MenuSheetProps {
  /** The name of the menu: the name of the trigger (menu/action-sheet-role). */
  label: string
  trigger: ReturnType<typeof menuTriggerProps>
  /** The element of the trigger. */
  triggerRef: RefObject<HTMLButtonElement | null>
  groups: readonly (MenuGroup | MenuChoiceGroup)[]
  destructive?: MenuItem
  open: boolean
  setOpen: (open: boolean) => void
  emit: (moment: Moment) => void
  /** The moment close comes at the release of a drag, before the sheet closes. false: the sheet stays open. */
  setClosing: (closing: boolean) => void
  /** The name of the close button for assistive technology. */
  closeLabel: string
}

export function MenuSheet({ label, trigger, triggerRef, groups, destructive, open, setOpen, emit, setClosing, closeLabel }: MenuSheetProps) {
  const [axes, setAxes] = useState(NO_AXES)
  // The sheet in the portal gets the axes of the trigger before the first frame.
  useLayoutEffect(() => {
    if (open) setAxes(axesOf(triggerRef.current))
  }, [open, triggerRef])
  // menu/action-sheet-close: a drag down, and Back.
  const surface = useRef<HTMLDivElement>(null)
  const scrim = useRef<HTMLDivElement>(null)
  const close = () => setOpen(false)
  const drag = useCloseDrag({ open, surface, scrim, onRelease: () => setClosing(true), onClose: close, onStay: () => setClosing(false) })
  useBack(open, close)
  const select = (item: MenuItem) => {
    if (item.disabled) return
    // menu/moment: select comes before close.
    emit('select')
    item.onSelect?.()
    setOpen(false)
  }
  return (
    <Dialog.Root open={open} onOpenChange={(next) => setOpen(next)} triggerId={trigger.id}>
      <Dialog.Trigger {...trigger} />
      <Dialog.Portal
        data-mono="menu"
        data-theme={axes.theme}
        // menu/action-sheet-rows: each item of the action sheet has the touch height, 44 px.
        data-density="touch"
        data-motion={axes.motion}
        // menu/direction-motion: the sheet comes up from the bottom edge in each reading direction.
        lang={axes.lang}
        dir={axes.dir}
      >
        <Dialog.Backdrop ref={scrim} data-part="scrim" className={sheetScrim} />
        {/* menu/action-sheet-role: a modal dialog with the name of the menu. Base UI makes the page behind it inert. */}
        <Dialog.Popup
          ref={surface}
          data-part="action-sheet"
          data-trigger={trigger.id}
          aria-label={label}
          aria-modal="true"
          className={sheetPopup}
          {...drag}
        >
          <div aria-hidden="true" data-part="handle" className={sheetHandle} />
          <div data-part="items" className={sheetList}>
            {groups.map((group, g) => (
              <Fragment key={g}>
                {g > 0 ? <div role="separator" data-part="separator" className={sheetSeparator} /> : null}
                <SheetGroup group={group} select={select} />
              </Fragment>
            ))}
            {/* menu/action-sheet-items: the destructive item stays last, after a separator. */}
            {destructive ? (
              <>
                <div role="separator" data-part="separator" className={sheetSeparator} />
                <SheetItem item={actionOf(destructive)} destructive select={select} />
              </>
            ) : null}
          </div>
          {/* The close button is for a screen reader on a touch screen: it cannot press the scrim. The keyboard has
              Escape, thus the button is not in the focus order. */}
          <Dialog.Close data-part="close" tabIndex={-1} className={sheetClose}>
            {closeLabel}
          </Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function SheetGroup({ group, select }: { group: MenuGroup | MenuChoiceGroup; select: (item: MenuItem) => void }) {
  const labelId = useId()
  const items = entriesOf(group).map((item, i) => <SheetItem key={i} item={item} destructive={false} select={select} />)
  if (!group.label && !isChoice(group)) return <>{items}</>
  return (
    <div role="group" aria-labelledby={group.label ? labelId : undefined} data-part="group" className={sheetList}>
      {group.label ? (
        <div id={labelId} data-part="group-label" className={menuGroupLabel}>
          {group.label}
        </div>
      ) : null}
      {items}
    </div>
  )
}

function SheetItem({ item, destructive, select }: { item: MenuEntry; destructive: boolean; select: (item: MenuItem) => void }) {
  const labelId = useId()
  const reasonId = useId()
  return (
    <button
      type="button"
      data-part={destructive ? 'destructive-item' : 'item'}
      // menu/disabled: a disabled item stays in the focus order and does not start its action.
      data-disabled={item.disabled ? '' : undefined}
      aria-disabled={item.disabled || undefined}
      // menu/choice: the items of the sheet are buttons. The pressed state tells which value applies.
      aria-pressed={item.checked}
      data-checked={item.checked ? '' : undefined}
      aria-labelledby={labelId}
      aria-describedby={item.disabled && item.disabledReason ? reasonId : undefined}
      onClick={() => select(item)}
      className={menuItem(destructive)}
    >
      {/* menu/shortcut-desktop: the action sheet shows no shortcut. */}
      <MenuItemContent item={item} labelId={labelId} destructive={destructive} shortcut={false} />
      <MenuItemReason item={item} id={reasonId} />
    </button>
  )
}
