// The popup with the calendar (contract: ir/contracts/date-picker.json): a dialog 4 px from the box. The date range picker
// uses it also. Base UI gives the role, the position, Escape, and the return of the focus to the control that
// had it: the input or the open button.
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Popover as Base } from '@base-ui/react/popover'
import { type ReactNode, type RefObject, useRef } from 'react'
import type { ComboboxAxes } from '../combobox/combobox.popup'
import { focusDay } from './date-picker.calendar'
import { popupPositioner, popupSurface } from './date-picker.variants'

export interface CalendarPopupProps {
  /** The axes of the field: the popup is in a portal. */
  axes: ComboboxAxes
  /** The box of the field. */
  anchor: RefObject<HTMLElement | null>
  /** The id of the label of the field: the name of the dialog. */
  labelledBy: string
  children: ReactNode
}

export function CalendarPopup({ axes, anchor, labelledBy, children }: CalendarPopupProps) {
  const popup = useRef<HTMLDivElement>(null)
  return (
    <DirectionProvider direction={axes.dir}>
      <Base.Portal>
        <Base.Positioner
          data-mono="date-picker"
          data-theme={axes.theme}
          data-density={axes.density}
          data-motion={axes.motion}
          dir={axes.dir}
          anchor={anchor}
          // Below the box, or above it if there is more space there. The classes give the gap of 4 px.
          side="bottom"
          align="start"
          collisionAvoidance={{ side: 'flip', align: 'shift', fallbackAxisSide: 'none' }}
          className={popupPositioner}
        >
          <Base.Popup
            ref={popup}
            data-part="popup"
            aria-labelledby={labelledBy}
            // date-picker/focus-day, also after a tap.
            initialFocus={() => focusDay(popup.current)}
            className={popupSurface}
          >
            {children}
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </DirectionProvider>
  )
}
