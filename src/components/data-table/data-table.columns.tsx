// The Columns menu of the Data table (data-table/columns): one checkbox item for each optional column. The Menu of the
// language has only actions. Thus this part uses the menu of Base UI, with the look of the Menu and of the Checkbox.
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Menu as Base } from '@base-ui/react/menu'
import { useLayoutEffect, useRef, useState } from 'react'
import { IconCheck, IconSettings } from '@monorithm/react/icons'
import type { Moment } from '@monorithm/react/lib/moments'
import { buttonIcon, buttonLayer } from '../button/button.variants'
import { checkboxBox } from '../checkbox/checkbox.variants'
import { axesOf, NO_AXES } from '../menu/menu.axes'
import { menuBackdrop, menuItem, menuItemLabel, menuPopup, menuPositioner, menuRoot, menuTrigger } from '../menu/menu.variants'
import { columnMark } from './data-table.variants'

interface Props {
  label: string
  columns: readonly { id: string; header: string }[]
  hidden: readonly string[]
  onToggle: (column: string, on: boolean) => void
  emit: (moment: Moment, variant?: string) => void
}

export function ColumnsMenu({ label, columns, hidden, onToggle, emit }: Props) {
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [axes, setAxes] = useState(NO_AXES)
  // The menu is in a portal: it gets the theme, the density, the motion, the language, and the direction of the trigger.
  useLayoutEffect(() => {
    if (open) setAxes(axesOf(trigger.current))
  }, [open])
  return (
    <span data-mono="menu" className={menuRoot}>
      <Base.Root
        open={open}
        onOpenChange={(next) => {
          // data-table/moment: the menu is a part of the table.
          emit(next ? 'open' : 'close')
          setOpen(next)
        }}
      >
        <Base.Trigger ref={trigger} data-mono="button" data-part="columns" className={menuTrigger(false, 'secondary', 'md')}>
          <span className={buttonLayer}>
            <span aria-hidden="true" className={buttonIcon}>
              <IconSettings />
            </span>
            {label}
          </span>
        </Base.Trigger>
        <DirectionProvider direction={axes.dir}>
          <Base.Portal>
            {axes.layer === NO_AXES.layer ? null : <Base.Backdrop data-part="backdrop" className={`${menuBackdrop} ${axes.layer}`} />}
            <Base.Positioner
              data-mono="menu"
              data-theme={axes.theme}
              data-density={axes.density}
              data-motion={axes.motion}
              lang={axes.lang}
              dir={axes.dir}
              side="bottom"
              align="end"
              sideOffset={axes.offset}
              className={`${menuPositioner} ${axes.layer}`}
            >
              <Base.Popup data-part="menu" className={menuPopup}>
                {columns.map((column) => {
                  const on = !hidden.includes(column.id)
                  return (
                    <Base.CheckboxItem
                      key={column.id}
                      label={column.header}
                      checked={on}
                      onCheckedChange={(next) => {
                        emit('toggle', next ? 'on' : 'off')
                        onToggle(column.id, next)
                      }}
                      className={menuItem(false)}
                    >
                      {/* The item tells its state. The box is only its look. */}
                      <span aria-hidden="true" data-mono="data-table" className={columnMark.place}>
                        <span data-mono="checkbox" className="contents">
                          <span data-checked={on ? '' : undefined} className={checkboxBox}>
                            {on ? <IconCheck className={columnMark.icon} /> : null}
                          </span>
                        </span>
                      </span>
                      <span className={menuItemLabel}>{column.header}</span>
                    </Base.CheckboxItem>
                  )
                })}
              </Base.Popup>
            </Base.Positioner>
          </Base.Portal>
        </DirectionProvider>
      </Base.Root>
    </span>
  )
}
