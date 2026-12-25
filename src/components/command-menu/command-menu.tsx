// The Command menu of the language (contract: command-menu). Base UI gives the behavior and the accessibility: the modal
// dialog, the focus, Escape, and the scroll lock, and the combobox with its listbox (command-menu.list.tsx). The tokens
// and the geometry of the contract give the look (command-menu.variants.ts, components.css).
import { Dialog as Base } from '@base-ui/react/dialog'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { type CSSProperties, type ReactElement, type Ref, useCallback, useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { cx } from '@monorithm/react/lib/cx'
import { giveRef } from '@monorithm/react/lib/give-ref'
import { useKeyboardInset } from '../action-bar/action-bar.keyboard'
import { axesOf, NO_AXES } from '../popover/popover.axes'
import { type CommandMenuKeys, keyShortcuts, useBack, useCommandKeys } from './command-menu.keys'
import { CommandList } from './command-menu.list'
import { matchCommands } from './command-menu.match'
import { type CommandMenuCommand, type CommandMenuGroup, type CommandMenuMessages, commandMenuMessages } from './command-menu.types'
import { commandScrim, commandSurface, commandViewport } from './command-menu.variants'

export interface CommandMenuProps {
  /** The commands, in groups with a name. The menu keeps their sequence (command-menu/match). */
  groups: readonly CommandMenuGroup[]
  /** A button that also opens the menu, for a user who does not know the keys (command-menu/trigger). */
  trigger?: ReactElement
  /** The keys that open the menu. ctrl-k turns off the / key. none turns off the two keys (command-menu/slash-off). */
  openKeys?: CommandMenuKeys
  open?: boolean
  defaultOpen?: boolean
  /** Called when the menu opens or closes. The moments open and close come first (command-menu/moment). */
  onOpenChange?: (open: boolean) => void
  /** Called when the text of the input changes. A menu that opens again has an empty text (command-menu/reset). */
  onQueryChange?: (query: string) => void
  /** false: the app or its server finds the commands, and the menu shows all of `groups`. The default is true. */
  filter?: boolean
  /** The app gets the commands from a server. The commands on the screen stay (command-menu/loading). */
  loading?: boolean
  messages?: Partial<CommandMenuMessages>
  /** The id of the surface. The data attributes also go to the surface. A closed menu has no surface. */
  id?: string
  /** The classes of the surface. */
  className?: string
  /** The description of the surface, for assistive technology. */
  'aria-describedby'?: string
  /** The surface. */
  ref?: Ref<HTMLElement>
}

export function CommandMenu({
  groups,
  trigger,
  openKeys = 'all',
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  onQueryChange,
  filter = true,
  loading = false,
  messages: ownMessages,
  id,
  className,
  ref,
  // The description and the data attributes go to the surface.
  ...native
}: CommandMenuProps) {
  const messages = { ...commandMenuMessages, ...ownMessages }
  const emit = useMoment('command-menu')
  const [state, setState] = useState(defaultOpen)
  const [query, setQuery] = useState('')
  const [axes, setAxes] = useState(NO_AXES)
  const controlled = openProp !== undefined
  const open = openProp ?? state
  const keyboard = useKeyboardInset(open)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const placeRef = useRef<HTMLSpanElement>(null)
  const surfaceId = useId()
  const surfaceRef = useRef<HTMLDivElement>(null)
  const surface = useCallback(
    (element: HTMLDivElement) => {
      surfaceRef.current = element
      const takeBack = giveRef<HTMLElement>(ref, element)
      return () => {
        surfaceRef.current = null
        takeBack()
      }
    },
    [ref],
  )
  const inputRef = useRef<HTMLInputElement>(null)
  const origin = useRef<HTMLElement | null>(null)
  const returned = useRef(false)
  const place = () => triggerRef.current ?? placeRef.current

  const setOpen = useCallback(
    (next: boolean) => {
      if (!controlled) setState(next)
      onOpenChange?.(next)
    },
    [controlled, onOpenChange],
  )
  const change = (next: string) => {
    setQuery(next)
    onQueryChange?.(next)
  }
  // command-menu/reset: at the end of the close, and at the open of a menu that did not complete its close.
  const reset = () => {
    if (query !== '') change('')
  }

  useCommandKeys({ keys: openKeys, open, place, onToggle: () => setOpen(!open) })
  useBack(open, () => setOpen(false))

  // command-menu/moment: open at the first frame of the entrance, close at the first frame of the exit.
  const wasOpen = useRef(false)
  useLayoutEffect(() => {
    if (open !== wasOpen.current) emit(open ? 'open' : 'close')
    wasOpen.current = open
  }, [open, emit])

  const onOpen = useEffectEvent(() => {
    returned.current = false
    // command-menu/focus: the place that the user came from. A press does not focus a button in each browser.
    const active = document.activeElement
    if (!surfaceRef.current?.contains(active)) {
      origin.current = active instanceof HTMLElement && active !== document.body ? active : triggerRef.current
    }
    setAxes(axesOf(place()))
    reset()
  })
  useLayoutEffect(() => {
    if (open) onOpen()
  }, [open])

  // command-menu/select: the menu closes, the focus goes back, and then the app does the command. Thus a command can move
  // the focus, and a dialog that it opens knows the place of the user.
  const run = (command: CommandMenuCommand) => {
    emit('select')
    returned.current = true
    flushSync(() => setOpen(false))
    if (wasOpen.current) returned.current = false
    else if (origin.current) origin.current.focus({ preventScroll: true })
    else inputRef.current?.blur()
    command.onSelect()
  }

  // command-menu/focus: Base UI returns the focus after the exit. It does not take the focus from a command, or from a
  // place that the app selected.
  const finalFocus = () => !returned.current && (document.activeElement === document.body || surfaceRef.current?.contains(document.activeElement) === true)

  const shown = useMemo(() => (filter ? matchCommands(groups, query) : groups.filter((group) => group.commands.length > 0)), [filter, groups, query])

  return (
    <Base.Root open={open} onOpenChange={(next) => setOpen(next)} onOpenChangeComplete={(next) => (next ? undefined : reset())}>
      {trigger ? (
        <Base.Trigger ref={triggerRef} render={trigger} aria-keyshortcuts={keyShortcuts[openKeys]} />
      ) : (
        // The menu gets the theme, the density, the motion, the language, and the direction of this place.
        <span ref={placeRef} hidden />
      )}
      <DirectionProvider direction={axes.dir}>
        <Base.Portal data-theme={axes.theme} data-density={axes.density} data-motion={axes.motion} lang={axes.lang} dir={axes.dir}>
          <Base.Backdrop data-part="scrim" className={commandScrim} />
          <Base.Viewport data-mono="command-menu" style={{ '--cmd-keyboard': `${keyboard}px` } as CSSProperties} className={commandViewport}>
            <Base.Popup
              {...native}
              ref={surface}
              id={id ?? surfaceId}
              data-part="surface"
              aria-modal="true"
              aria-label={messages.label}
              initialFocus={inputRef}
              finalFocus={finalFocus}
              className={cx(commandSurface, className)}
            >
              <CommandList
                groups={shown}
                query={query}
                onQuery={change}
                loading={loading}
                messages={messages}
                inputRef={inputRef}
                onRun={run}
              />
            </Base.Popup>
          </Base.Viewport>
        </Base.Portal>
      </DirectionProvider>
    </Base.Root>
  )
}
