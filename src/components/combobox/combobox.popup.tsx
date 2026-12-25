// The container of the list (contract: ir/contracts/combobox.json): a popover at the box, or a full-screen search at a
// width of less than 768 px. The portal gets the axes of the field.
import { Combobox as Base } from '@base-ui/react/combobox'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { type CSSProperties, type ReactNode, type RefObject, useSyncExternalStore } from 'react'
import { IconBack, IconSearch } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { tokens } from '@monorithm/react/tokens/values'
import {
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

/** The media of the full-screen search: a width of less than 768 px (combobox/screen). */
export const SCREEN_MEDIA = `(width < ${tokens['breakpoint.tablet'].value.value}px)`

const media = (): MediaQueryList | undefined =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(SCREEN_MEDIA) : undefined
function subscribe(onChange: () => void): () => void {
  const query = media()
  query?.addEventListener('change', onChange)
  return () => query?.removeEventListener('change', onChange)
}
/** The container for the width of the window. The server and the first render of the client give the popover. */
export function useComboboxContainer(container?: ComboboxContainer): ComboboxContainer {
  const narrow = useSyncExternalStore(
    subscribe,
    () => media()?.matches === true,
    () => false,
  )
  return container ?? (narrow ? 'screen' : 'popover')
}

/** The axes of the field, for the portal: the portal is not inside the elements of the field. */
export interface ComboboxAxes {
  theme?: string
  density?: string
  motion?: string
  dir: 'ltr' | 'rtl'
}

export const NO_AXES: ComboboxAxes = { dir: 'ltr' }

/** Read the axes at the press that opens the list. Thus the first frame has them, and reduced motion has no move. */
export function axesOf(element: HTMLElement | null): ComboboxAxes {
  if (!element) return NO_AXES
  const axis = (name: string) => element.closest(`[${name}]`)?.getAttribute(name) ?? undefined
  return { theme: axis('data-theme'), density: axis('data-density'), motion: axis('data-motion'), dir: axis('dir') === 'rtl' ? 'rtl' : 'ltr' }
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
  children: ReactNode
}

export function ComboboxPopup(props: ComboboxPopupProps) {
  const { axes, container, labelledBy, label, width = comboboxPopupWidth, mono, inputRef, finalFocus, children } = props
  const screen = container === 'screen'
  return (
    <DirectionProvider direction={axes.dir}>
      <Base.Portal>
        <Base.Positioner
          data-mono="combobox"
          data-theme={axes.theme}
          // combobox/screen: the full-screen search is for a phone, thus it has the touch density.
          data-density={screen ? 'touch' : axes.density}
          data-motion={axes.motion}
          dir={axes.dir}
          // combobox/list: below the box, or above it if there is more space there. The classes give the gap of 4 px.
          side="bottom"
          align="start"
          style={screen ? FULL : undefined}
          className={screen ? comboboxScreenPositioner : comboboxPositioner}
        >
          <Base.Popup
            data-mono={mono}
            data-part={screen ? 'screen' : 'list'}
            aria-label={label}
            aria-labelledby={labelledBy}
            initialFocus={inputRef}
            finalFocus={finalFocus ? () => finalFocus() ?? true : undefined}
            className={screen ? comboboxScreen : cx(comboboxPopup, width)}
          >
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
  onKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void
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
        <button type="button" data-part="close" aria-label={close} onClick={onClose} className={comboboxButton}>
          <IconBack />
        </button>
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
