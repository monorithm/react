// The Menu of the language (contract: ir/contracts/menu.json). A button opens a list of the actions of an item, 4 px
// from the button. At a width of less than 768 px, the same items open in an action sheet (menu.sheet.tsx). Base UI
// Menu gives the behavior and the accessibility of the menu: the roles, the keys, the typeahead, the focus, and the
// position. The tokens and the geometry of the contract give the look (menu.variants.ts, components.css).
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Menu as Base } from '@base-ui/react/menu'
import { Fragment, type MouseEvent, type ReactElement, type ReactNode, type Ref, type RefObject, useCallback, useId, useLayoutEffect, useRef, useState } from 'react'
import { useControlRef } from '@monorithm/react/hooks/use-control-ref'
import { useFocusReturn } from '@monorithm/react/hooks/use-focus-after'
import { media, useMediaQuery } from '@monorithm/react/hooks/use-media-query'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { cx } from '@monorithm/react/lib/cx'
import { elementOf } from '@monorithm/react/lib/element-of'
import type { Moment } from '@monorithm/react/lib/moments'
import type { ButtonNativeProps } from '../button/button'
import type { Size } from '../button/button.variants'
import { useIconTip } from '../tooltip/tooltip.tip'
import { NO_AXES, useMenuAxes } from './menu.axes'
import { actionOf, entriesOf, isChoice, type MenuChoiceGroup, type MenuEntry, type MenuGroup, type MenuItem, MenuItemContent, MenuItemReason } from './menu.item'
import { MenuSheet } from './menu.sheet'
import { menuTriggerProps } from './menu.trigger'
import { menuBackdrop, menuGroup, menuGroupLabel, menuItem, menuPopup, menuPositioner, menuRoot, menuSeparator, type MenuTriggerVariant } from './menu.variants'

/** The container of the items: the menu at the trigger, or the action sheet at the bottom edge (menu/surfaces). */
export type MenuContainer = 'menu' | 'action-sheet'

/**
 * The trigger is the element of the menu: it gets the ref, the id, the classes, the data attributes, and each handler.
 * Thus a menu can be the trigger of a tooltip.
 */
interface CommonProps extends ButtonNativeProps {
  /** The name of the trigger: "Product actions" (menu/name). The menu and the action sheet have this name too. */
  label: string
  /**
   * The item that removes data, in the danger text color: "Delete product". It is the last item, after a separator
   * (menu/destructive, menu/destructive-sign).
   */
  destructive?: MenuItem
  /**
   * The container of the items. With no value, the action sheet at a width of less than 768 px, and the menu at the
   * trigger on a larger screen (menu/action-sheet, menu/tablet).
   */
  container?: MenuContainer
  /** The menu is open at the first render. */
  defaultOpen?: boolean
  /** Called when the menu opens or closes. The moments open and close come first (menu/moment). */
  onOpenChange?: (open: boolean) => void
  /** The name of the close button of the action sheet, for assistive technology. The default is "Close". */
  closeLabel?: string
  /** The id of the trigger. */
  id?: string
  /** The classes of the trigger. */
  className?: string
  'aria-describedby'?: string
  /** Called at a press on the trigger. To know if the menu is open, use onOpenChange. */
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void
  /** The trigger. */
  ref?: Ref<HTMLButtonElement>
}

/** The button of the menu (menu/trigger). */
interface ButtonTriggerProps {
  trigger?: undefined
  /**
   * The icon of the trigger, for example three dots. With an icon, the trigger is an icon button and the label is its
   * text name for assistive technology. With no icon, the trigger is a button that shows the label (menu/trigger).
   */
  icon?: ReactNode
  /** The variant of the trigger. The default is ghost for an icon button and secondary for a button. */
  variant?: MenuTriggerVariant
  /** The size of the trigger. */
  size?: Size
  /** A disabled trigger stays in the focus order, and its menu does not open (menu/disabled-trigger). */
  disabled?: boolean
  /** The cause of the disabled state, for assistive technology: "Publish the product first" (menu/disabled-trigger). */
  disabledReason?: string
}

/** A different control that opens the menu (menu/trigger-element). */
interface ElementTriggerProps {
  /**
   * The control that opens the menu, for example `<AvatarButton name="Alex Kim" />` or a `Chip` with the variant menu. It
   * keeps its own look, its own name, and its own disabled state. The label is then the name of the action sheet.
   */
  trigger: ReactElement
  icon?: undefined
  variant?: undefined
  size?: undefined
  disabled?: undefined
  disabledReason?: undefined
}

/** One group with no name, or groups. A separator divides two groups (menu/group, menu/separator). */
type ItemsProps =
  | { items: readonly MenuItem[]; groups?: undefined }
  | {
      /** Groups of actions, and groups that select one value (menu/choice). */
      groups: readonly (MenuGroup | MenuChoiceGroup)[]
      items?: undefined
    }

export type MenuProps = CommonProps & (ButtonTriggerProps | ElementTriggerProps) & ItemsProps

export function Menu({
  label,
  trigger: control,
  icon,
  variant,
  size = 'md',
  items,
  groups = [{ items: items ?? [] }],
  destructive,
  container: ownContainer,
  disabled: ownDisabled,
  disabledReason,
  defaultOpen,
  onOpenChange,
  closeLabel = 'Close',
  id,
  className,
  'aria-describedby': describedBy,
  ref,
  ...native
}: MenuProps) {
  const element = control && elementOf(control)
  const emit = useMoment('menu')
  const autoId = useId()
  // menu/trigger-element: the element of the app has its own id and its own disabled state.
  const given = element?.props as { id?: string; disabled?: boolean } | undefined
  const disabled = ownDisabled ?? given?.disabled
  const triggerId = id ?? given?.id ?? autoId
  const reasonId = useId()
  const reason = ownDisabled && disabledReason ? reasonId : undefined
  // menu/action-sheet: a width of less than 768 px. A tablet is wider: its menu opens at the trigger (menu/tablet).
  const phone = useMediaQuery(media.belowTablet)
  const container = ownContainer ?? (phone ? 'action-sheet' : 'menu')
  const triggerRef = useRef<HTMLButtonElement>(null)
  // menu/container-change: each container has its own trigger element. The new one gets the focus of the old one.
  const setTrigger = useControlRef(triggerRef, ref)

  const [open, setOpenState] = useState(defaultOpen === true && !disabled)
  const isOpen = useRef(open)
  // menu/moment: the last moment. The release of a drag gives close before the sheet closes.
  const told = useRef(open)
  const tell = useCallback(
    (next: boolean) => {
      if (told.current !== next) emit(next ? 'open' : 'close')
      told.current = next
    },
    [emit],
  )
  const setOpen = useCallback(
    (next: boolean) => {
      // menu/disabled-trigger: the menu of a disabled trigger does not open. menu/moment-trigger: thus no moment.
      if (next && disabled) return
      if (isOpen.current === next) return
      isOpen.current = next
      // menu/moment and menu/moment-trigger: open when the menu opens, close when it closes. A press on the trigger
      // emits no moment press.
      tell(next)
      setOpenState(next)
      onOpenChange?.(next)
    },
    [disabled, tell, onOpenChange],
  )
  const setClosing = (closing: boolean) => {
    if (closing) tell(false)
    else told.current = true
  }

  // menu/trigger-tooltip: a trigger with only an icon shows its name, as an icon button does. The element of the app has its own tip.
  const iconOnly = !element && icon !== undefined && icon !== null
  const { native: attributes, tip } = useIconTip(iconOnly ? (ownDisabled && disabledReason) || label : undefined, native)
  const trigger = menuTriggerProps({ element, native: attributes, ref: setTrigger, id: triggerId, label, icon, variant, size, disabled, reasonId: reason, describedBy, className })
  const shared = { trigger, triggerRef, groups, destructive, open, setOpen, emit }

  return (
    <span data-mono="menu" data-container={container} className={menuRoot}>
      {/* menu/surfaces: the two containers show the same items, in the same order, with the same actions. */}
      {container === 'action-sheet' ? <MenuSheet {...shared} label={label} closeLabel={closeLabel} setClosing={setClosing} /> : <MenuPopover {...shared} />}
      {reason ? (
        <span id={reasonId} hidden>
          {disabledReason}
        </span>
      ) : null}
      {tip}
    </span>
  )
}

interface PopoverProps {
  trigger: ReturnType<typeof menuTriggerProps>
  triggerRef: RefObject<HTMLButtonElement | null>
  groups: readonly (MenuGroup | MenuChoiceGroup)[]
  destructive?: MenuItem
  open: boolean
  setOpen: (open: boolean) => void
  emit: (moment: Moment) => void
}

function MenuPopover({ trigger, triggerRef, groups, destructive, open, setOpen, emit }: PopoverProps) {
  const axes = useMenuAxes(open, triggerRef)
  // menu/escape: the focus goes back to the trigger. If the action removes the trigger, it goes to the next control.
  const finalFocus = useFocusReturn(open, triggerRef)
  return (
    <Base.Root open={open} onOpenChange={(next) => setOpen(next)} triggerId={trigger.id}>
      <Base.Trigger {...trigger} />
      {/* menu/direction: in right-to-left, the start edge is the right edge of the trigger. */}
      <DirectionProvider direction={axes.dir}>
        <Base.Portal>
          {axes.layer === NO_AXES.layer ? null : <Base.Backdrop data-part="backdrop" className={cx(menuBackdrop, axes.layer)} />}
          <Base.Positioner
            data-mono="menu"
            data-theme={axes.theme}
            data-density={axes.density}
            data-motion={axes.motion}
            lang={axes.lang}
            dir={axes.dir}
            // menu/position: 4 px below the trigger, at its start edge. If the menu does not fit below, 4 px above it.
            side="bottom"
            align="start"
            sideOffset={axes.offset}
            // menu/position-flip: if the menu does not fit at the start edge, it aligns with the end edge. Then it moves
            // inside the window.
            collisionAvoidance={{ side: 'flip', align: 'flip', fallbackAxisSide: 'none' }}
            className={cx(menuPositioner, axes.layer)}
          >
            <Base.Popup data-part="menu" data-trigger={axes.trigger} finalFocus={finalFocus} className={menuPopup}>
              {groups.map((group, g) => (
                <Fragment key={g}>
                  {g > 0 ? <Base.Separator data-part="separator" className={menuSeparator} /> : null}
                  <PopoverGroup group={group} emit={emit} />
                </Fragment>
              ))}
              {/* menu/destructive: the destructive item is the last item, after a separator. */}
              {destructive ? (
                <>
                  <Base.Separator data-part="separator" className={menuSeparator} />
                  <PopoverItem item={actionOf(destructive)} destructive emit={emit} />
                </>
              ) : null}
            </Base.Popup>
          </Base.Positioner>
        </Base.Portal>
      </DirectionProvider>
    </Base.Root>
  )
}

function PopoverGroup({ group, emit }: { group: MenuGroup | MenuChoiceGroup; emit: (moment: Moment) => void }) {
  const content = (
    <>
      {group.label ? (
        <Base.GroupLabel data-part="group-label" className={menuGroupLabel}>
          {group.label}
        </Base.GroupLabel>
      ) : null}
      {entriesOf(group).map((item, i) => (
        <PopoverItem key={i} item={item} destructive={false} emit={emit} />
      ))}
    </>
  )
  // menu/choice: the items are radio items of the menu.
  if (isChoice(group)) {
    return (
      <Base.RadioGroup value={group.value} data-part="group" className={menuGroup}>
        {content}
      </Base.RadioGroup>
    )
  }
  // menu/item-name: the accessibility tree shows the group with its label as its name.
  return group.label ? (
    <Base.Group data-part="group" className={menuGroup}>
      {content}
    </Base.Group>
  ) : (
    content
  )
}

function PopoverItem({ item, destructive, emit }: { item: MenuEntry; destructive: boolean; emit: (moment: Moment) => void }) {
  const labelId = useId()
  const reasonId = useId()
  const props = {
    label: item.label,
    // menu/disabled: Base UI stops the action. The arrow keys can move the focus to the item.
    disabled: item.disabled,
    // menu/role and menu/item-name: the label is the name, and the item tells its shortcut.
    'aria-labelledby': labelId,
    'aria-keyshortcuts': item.shortcut,
    'aria-describedby': item.disabled && item.disabledReason ? reasonId : undefined,
    'data-part': destructive ? 'destructive-item' : 'item',
    onClick: () => {
      if (item.disabled) return
      // menu/moment: select comes at the choice of the item. Then Base UI closes the menu: close comes after select.
      emit('select')
      item.onSelect?.()
    },
    className: menuItem(destructive),
    children: (
      <>
        <MenuItemContent item={item} labelId={labelId} destructive={destructive} shortcut />
        <MenuItemReason item={item} id={reasonId} />
      </>
    ),
  }
  // menu/choice: the menu closes after the selection, as after an action.
  return item.value === undefined ? <Base.Item {...props} /> : <Base.RadioItem {...props} value={item.value} closeOnClick />
}
