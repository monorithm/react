// The toolbar of the Rich text editor (rich-text-editor/toolbar). Base UI Toolbar gives the role, one place in the sequence
// of the Tab key, and the arrow keys (rich-text-editor/toolbar-keys).
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Toolbar } from '@base-ui/react/toolbar'
import { Fragment, type MouseEvent, type ReactElement, type Ref, useCallback, useLayoutEffect, useRef, useState } from 'react'
import { useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { useMediaQuery } from '@monorithm/react/hooks/use-media-query'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconBold, IconCode, IconCodeBlock, IconItalic, IconListBullet, IconListNumber, IconMore, IconQuote, IconRedo, IconStrikethrough, IconUndo } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { giveRef } from '@monorithm/react/lib/give-ref'
import { Menu } from '../menu'
import { Tooltip } from '../tooltip'
import type { Engine } from './rich-text-editor.engine'
import { isZoomed, subscribeToView, useDirectionOf, useStore } from './rich-text-editor.hooks'
import { type KeyName, shownKeys, spokenKeys } from './rich-text-editor.keys'
import type { RichTextEditorMessages } from './rich-text-editor.messages'
import { BLOCKS, MARKS, type RichTextEditorFormat } from './rich-text-editor.types'
import { formatButton, separator, type ToolbarPlace, toolbars } from './rich-text-editor.variants'

export const FORMAT_ICONS: Record<RichTextEditorFormat, ReactElement> = {
  bold: <IconBold />,
  italic: <IconItalic />,
  strike: <IconStrikethrough />,
  code: <IconCode />,
  bullets: <IconListBullet />,
  numbers: <IconListNumber />,
  quote: <IconQuote />,
  codeBlock: <IconCodeBlock />,
}

/** A press with a pointer does not move the focus: the text keeps it with its selection. */
export const keepFocus = (event: MouseEvent) => event.preventDefault()
/**
 * The same for a press between two buttons (rich-text-editor/toolbar-keys): on a phone, the keyboard closes when the text loses
 * the focus. The events of the More menu, which is in a portal, come here too.
 */
const keepFocusBetween = (event: MouseEvent) => {
  const target = event.target as Element
  if (event.currentTarget.contains(target) && !target.closest('button')) event.preventDefault()
}

/** A press on a format, with its moment (rich-text-editor/moment). */
export function usePressFormat(engine: Engine): (format: RichTextEditorFormat) => void {
  const emit = useMoment('rich-text-editor')
  return (format) => {
    const on = engine.toggle(format)
    if (on !== null) emit('select', on ? 'on' : 'off')
  }
}

/** rich-text-editor/overflow: true when the three groups are wider than the toolbar. */
function useNarrow(ref: { current: HTMLElement | null }, enabled: boolean): boolean {
  const [narrow, setNarrow] = useState(false)
  // The width of the toolbar with its three groups.
  const full = useRef(0)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element || !enabled) return
    const measure = () => {
      if (narrow) return void (element.clientWidth >= full.current && setNarrow(false))
      if (element.scrollWidth <= element.clientWidth) return
      full.current = element.scrollWidth
      setNarrow(true)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref, enabled, narrow])
  return enabled && narrow
}

export interface EditorToolbarProps {
  engine: Engine
  messages: RichTextEditorMessages
  /** The toolbar of the full-screen editor. */
  isScreen?: boolean
  /** The on-screen keyboard is open: the toolbar of the field goes above it. */
  aboveKeyboard?: boolean
  /** The id of the text box. */
  textId: string
  /** The toolbar of a disabled field: no key and no press gets to it. */
  inert?: boolean
  className?: string
  ref?: Ref<HTMLDivElement>
}

/** The button that the Tab key goes to. */
export const tabStop = (toolbar: HTMLElement | null) => toolbar?.querySelector<HTMLElement>('[tabindex="0"]')

/** Moves the focus to the button that the Tab key goes to. */
export const focusToolbar = (toolbar: HTMLElement | null) => tabStop(toolbar)?.focus()

export function EditorToolbar({ engine, messages, isScreen = false, aboveKeyboard = false, textId, inert, className, ref }: EditorToolbarProps) {
  const place: ToolbarPlace = isScreen ? 'screen' : aboveKeyboard ? 'keyboard' : 'field'
  const emit = useMoment('rich-text-editor')
  const press = usePressFormat(engine)
  const own = useRef<HTMLDivElement>(null)
  const setRef = useCallback(
    (element: HTMLDivElement) => {
      own.current = element
      return giveRef(ref, element)
    },
    [ref],
  )
  const on = useStore(engine.view, (view) => view.on)
  const blocked = useStore(engine.view, (view) => view.blocked)
  const canUndo = useStore(engine.view, (view) => view.canUndo)
  const canRedo = useStore(engine.view, (view) => view.canRedo)
  const dir = useDirectionOf(own)
  const narrow = useNarrow(own, place === 'field')
  // rich-text-editor/keyboard-toolbar: the user can move the visual viewport in the window. The toolbar stays at its bottom
  // edge, and no part of the editor renders again.
  useLayoutEffect(() => {
    const [element, view] = [own.current, window.visualViewport]
    if (place !== 'keyboard' || !element || !view) return
    const follow = () => {
      if (!isZoomed()) element.style.setProperty('--rte-keyboard', `${Math.max(Math.round(window.innerHeight - view.height - view.offsetTop), 0)}px`)
    }
    follow()
    return subscribeToView(follow)
  }, [place])
  // The button with the focus can go into the More menu.
  useKeptFocus(own, () => own.current?.querySelector<HTMLElement>('[tabindex="0"]'))

  const button = (name: KeyName, label: string, icon: ReactElement, available: boolean, onPress: () => void, pressed?: boolean) => (
    <FormatTooltip key={name} name={name} label={label}>
      <Toolbar.Button data-part="button" data-format={name} aria-label={label} aria-pressed={pressed} disabled={!available} onMouseDown={keepFocus} onClick={onPress} className={formatButton}>
        {icon}
      </Toolbar.Button>
    </FormatTooltip>
  )
  const format = (name: RichTextEditorFormat) => button(name, messages.formats[name], FORMAT_ICONS[name], !blocked.includes(name), () => press(name), on.includes(name))
  const step = (run: () => void) => () => {
    emit('press')
    run()
  }
  // rich-text-editor/toolbar-keys: the More menu gives the focus back to its button when it closes. After an action, the
  // text gets it.
  const acted = useRef(false)
  const inMenu = (run: () => void) => () => {
    acted.current = true
    run()
  }

  const history = narrow ? (
    <Toolbar.Button
      render={
        <Menu
          label={messages.more}
          icon={<IconMore />}
          onOpenChange={(open) => open && (acted.current = false)}
          onFocus={() => {
            if (acted.current) engine.focus()
            acted.current = false
          }}
          items={[
            { label: messages.undo, icon: <IconUndo />, shortcut: shownKeys('undo'), disabled: !canUndo, onSelect: inMenu(engine.undo) },
            { label: messages.redo, icon: <IconRedo />, shortcut: shownKeys('redo'), disabled: !canRedo, onSelect: inMenu(engine.redo) },
          ]}
        />
      }
    />
  ) : (
    <>
      {button('undo', messages.undo, <IconUndo />, canUndo, step(engine.undo))}
      {button('redo', messages.redo, <IconRedo />, canRedo, step(engine.redo))}
    </>
  )
  const marks = <>{MARKS.map(format)}</>
  const blocks = <>{BLOCKS.map(format)}</>
  // rich-text-editor/screen: above the keyboard, the formats come first.
  const groups = place === 'field' ? { history, marks, blocks } : { marks, blocks, history }

  return (
    <DirectionProvider direction={dir}>
      <Toolbar.Root
        ref={setRef}
        data-part="toolbar"
        data-place={place}
        // Firefox makes a box that scrolls a stop of the Tab key.
        tabIndex={-1}
        onMouseDown={keepFocusBetween}
        aria-label={messages.toolbar}
        aria-controls={textId}
        inert={inert}
        className={cx(toolbars[place], className)}
      >
        {Object.entries(groups).map(([name, group], i) => (
          <Fragment key={name}>
            {i > 0 ? <Toolbar.Separator data-part="separator" className={separator} /> : null}
            {group}
          </Fragment>
        ))}
      </Toolbar.Root>
    </DirectionProvider>
  )
}

/** rich-text-editor/tooltip: the name and the key, on a device with hover only. */
export function FormatTooltip({ name, label, children }: { name: KeyName; label: string; children: ReactElement<{ 'aria-describedby'?: string }> }) {
  const hover = useMediaQuery('(hover: hover)')
  return (
    <Tooltip label={label} keys={hover ? shownKeys(name) : undefined} aria-keyshortcuts={hover ? spokenKeys(name) : undefined}>
      {children}
    </Tooltip>
  )
}
