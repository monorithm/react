// The container of the list (contract: ir/contracts/combobox.json): a popover at the box, or a full-screen search at a
// width of less than 768 px. The portal gets the axes of the field.
import { Combobox as Base } from '@base-ui/react/combobox'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { type CSSProperties, type MouseEvent, type ReactNode, type RefObject, useEffect, useRef, useState } from 'react'
import { media, useMediaQuery } from '@monorithm/react/hooks/use-media-query'
import { IconBack, IconSearch } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { type OverlayLayer, overlayLayer } from '@monorithm/react/lib/overlay-layer'
import { Tooltip } from '../tooltip/tooltip'
import { type ComboboxKeyEvent, type FieldFocus, FieldList } from './combobox.control'
import {
  comboboxBackdrop,
  comboboxBox,
  comboboxButton,
  comboboxInput,
  comboboxPopup,
  comboboxPopupWidth,
  comboboxPositioner,
  comboboxScreen,
  comboboxScreenHeader,
  comboboxScreenPositioner,
  comboboxSearchIcon,
  comboboxVars,
} from './combobox.variants'

/** The container of the list. */
export type ComboboxContainer = 'popover' | 'screen'

/**
 * The container for the width of the window (combobox/screen). The server and the hydration give the popover. An open list
 * keeps its container: when a phone turns, the user keeps the text of the search and the days of a range. After the close, the
 * container changes one task later: the focus is then in its final place, for example in the next field.
 */
export function useComboboxContainer(container: ComboboxContainer | undefined, open: boolean): ComboboxContainer {
  const narrow = useMediaQuery(media.belowTablet)
  const next = container ?? (narrow ? 'screen' : 'popover')
  const [kept, setKept] = useState<ComboboxContainer | null>(null)
  if (open && kept === null) setKept(next)
  useEffect(() => {
    if (open || kept === null) return
    const timer = setTimeout(() => setKept(null))
    return () => clearTimeout(timer)
  }, [open, kept])
  return kept ?? next
}

/** The axes of the field, for the portal: the portal is not inside the elements of the field. */
export interface ComboboxAxes {
  theme?: string
  density?: string
  motion?: string
  lang?: string
  dir: 'ltr' | 'rtl'
  /** The layer of the list: above the page, or above the dialog or the sheet that has the field. */
  layer: OverlayLayer
  /** The id of the control. A dialog that a selection opens gives the focus back to the control. */
  trigger?: string
  /** The box of the field. The area below the list does not cover it (backdropOf). */
  box?: HTMLElement
}

export const NO_AXES: ComboboxAxes = { dir: 'ltr', layer: overlayLayer(null) }

/** The direction of the layout of an element. */
export const directionOf = (element: Element): ComboboxAxes['dir'] => (getComputedStyle(element).direction === 'rtl' ? 'rtl' : 'ltr')

/**
 * Read the axes at the press that opens the list. Thus the first frame has them, and reduced motion has no move. The control
 * is the element of the field that takes the focus.
 */
export function axesOf(element: HTMLElement | null, control: HTMLElement | null = element): ComboboxAxes {
  if (!element) return NO_AXES
  const axis = (name: string) => element.closest(`[${name}]`)?.getAttribute(name) ?? undefined
  return {
    theme: axis('data-theme'),
    density: axis('data-density'),
    motion: axis('data-motion'),
    lang: axis('lang'),
    dir: directionOf(element),
    layer: overlayLayer(element),
    trigger: control?.id || undefined,
    box: element,
  }
}

const aroundOf = ({ left, top, right, bottom }: DOMRect) => {
  const points = [[left, top], [right, top], [right, bottom], [left, bottom], [left, top]].map(([x, y]) => `${x}px ${y}px`)
  return `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${points.join(', ')})`
}
/**
 * The hole of the area is always at the box. The box can move while the list is open: a sheet moves in, the window gets a
 * new size, and a chip starts a new line.
 */
const followBox = (box: HTMLElement | undefined) => (area: HTMLElement | null) => {
  if (!area || !box) return undefined
  let frame = 0
  const follow = () => {
    area.style.clipPath = aroundOf(box.getBoundingClientRect())
    frame = requestAnimationFrame(follow)
  }
  follow()
  return () => cancelAnimationFrame(frame)
}

/**
 * The properties of the area below a list that opens from a sheet or a dialog (combobox/layer). The user does not see it. A
 * press on it closes only the list: without it, the press also closes the sheet. The box of the field is not in the area,
 * and the focus stays in the field.
 */
export const backdropOf = (axes: ComboboxAxes) =>
  axes.layer === NO_AXES.layer
    ? null
    : {
        'data-part': 'backdrop',
        ref: followBox(axes.box),
        className: cx(comboboxBackdrop, axes.layer),
        onMouseDown: (event: MouseEvent) => event.preventDefault(),
      }

const FULL: CSSProperties = { position: 'fixed', inset: 0, transform: 'none', width: '100%', height: '100dvh' }

export interface ComboboxPopupProps {
  axes: ComboboxAxes
  container: ComboboxContainer
  /** The name of the full-screen search. */
  labelledBy?: string
  label?: string
  /** The classes of the width. The default is the width of the box. */
  width?: string
  /** The id of the contract of the owner, if the width comes from its geometry. */
  mono?: string
  /** The input in the container. It gets the focus when the container opens, also after a tap. */
  inputRef?: RefObject<HTMLInputElement | null>
  /** The element that gets the focus when the container closes. With no value, or with null, the trigger gets it. */
  finalFocus?: () => HTMLElement | null
  /** The focus of the field: the list is a part of the field (combobox/field-focus). */
  focus: FieldFocus
  /** The container is not a child of the root of the field: it gives its focus events to the field. */
  outside?: boolean
  /** The name of the buttons that only a screen reader shows. Each one closes the list. */
  close: string
  children: ReactNode
}

/** The two buttons of Base UI that only a screen reader shows: one before the input, and one after the list. */
const HIDDEN_BUTTONS = 'span[role="button"][aria-label="Dismiss"]'
/**
 * Base UI has only an English name for its hidden buttons. The field gives them the text of the app each time the list
 * opens. The full-screen search has its own button, thus it does not need them.
 */
function useCloseButtons(name: string, screen: boolean, axes: ComboboxAxes, places: () => (Element | null | undefined)[]) {
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      for (const button of places().flatMap((place) => [...(place?.querySelectorAll(HIDDEN_BUTTONS) ?? [])])) {
        if (screen) button.setAttribute('aria-hidden', 'true')
        else button.setAttribute('aria-label', name)
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [name, screen, axes])
}

/** The user moved the focus to a different control of the page: the container does not take it back. */
const isElsewhere = (popup: HTMLElement | null): boolean => {
  const now = popup?.ownerDocument.activeElement
  return now != null && now !== popup?.ownerDocument.body && !popup?.contains(now)
}

export function ComboboxPopup(props: ComboboxPopupProps) {
  const { axes, container, labelledBy, label, width = comboboxPopupWidth, mono, inputRef, finalFocus, focus, outside, close, children } = props
  const screen = container === 'screen'
  const popup = useRef<HTMLDivElement>(null)
  const backdrop = screen ? null : backdropOf(axes)
  useCloseButtons(close, screen, axes, () => [focus.root.current, popup.current?.parentElement])
  return (
    <DirectionProvider direction={axes.dir}>
      <Base.Portal>
        {backdrop && <Base.Backdrop {...backdrop} />}
        <Base.Positioner
          data-mono="combobox"
          data-theme={axes.theme}
          // combobox/screen: the full-screen search is for a phone, thus it has the touch density.
          data-density={screen ? 'touch' : axes.density}
          data-motion={axes.motion}
          lang={axes.lang}
          dir={axes.dir}
          // combobox/list: below the box, or above it if there is more space there. The classes give the gap of 4 px.
          side="bottom"
          align="start"
          style={screen ? FULL : undefined}
          className={screen ? comboboxScreenPositioner : cx(axes.layer, comboboxPositioner)}
        >
          <Base.Popup
            ref={popup}
            data-mono={mono}
            data-part={screen ? 'screen' : 'list'}
            data-trigger={axes.trigger}
            aria-label={label}
            aria-labelledby={labelledBy}
            initialFocus={inputRef}
            finalFocus={finalFocus ? () => !isElsewhere(popup.current) && (finalFocus() ?? true) : undefined}
            onFocus={outside ? focus.onFocus : undefined}
            onBlur={outside ? focus.onBlur : undefined}
            className={screen ? comboboxScreen : cx(comboboxPopup, width)}
          >
            <FieldList focus={focus} />
            {children}
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </DirectionProvider>
  )
}

export interface ComboboxSearchBarProps {
  inputRef: RefObject<HTMLInputElement | null>
  /** The id of the label: the name of the input. */
  labelledBy?: string
  label?: string
  placeholder?: string
  onKeyDown?: (event: ComboboxKeyEvent) => void
  /** With a name, the bar has a button at the start side that closes the search. */
  close?: string
  onClose?: () => void
  /** The content after the box, for example the button Done. */
  end?: ReactNode
}

/** The bar at the top of a list with its own input: the full-screen search, and the country list of a phone field. */
export function ComboboxSearchBar({ inputRef, labelledBy, label, placeholder, onKeyDown, close, onClose, end }: ComboboxSearchBarProps) {
  return (
    <div className={cx(comboboxVars, comboboxScreenHeader)}>
      {close ? (
        <Tooltip label={close}>
          <button type="button" data-part="close" aria-label={close} onClick={onClose} className={comboboxButton}>
            <IconBack />
          </button>
        </Tooltip>
      ) : null}
      <div data-part="search" className={cx(comboboxBox, 'flex-1')}>
        <span aria-hidden="true" className={comboboxSearchIcon}>
          <IconSearch />
        </span>
        <Base.Input
          ref={inputRef}
          data-part="input"
          aria-label={label}
          aria-labelledby={labelledBy}
          placeholder={placeholder}
          enterKeyHint="search"
          onKeyDown={onKeyDown}
          className={comboboxInput}
        />
      </div>
      {end}
    </div>
  )
}
