// The content of the command menu (contract: command-menu): the input, the list in groups, and the footer. Base UI (the
// autocomplete) gives the combobox, the listbox, the active option, and the arrow keys. It must be in a Dialog.Popup.
import { Autocomplete } from '@base-ui/react/autocomplete'
import { Dialog } from '@base-ui/react/dialog'
import { type RefObject, useEffect, useMemo, useState } from 'react'
import { IconClose, IconSearch } from '@monorithm/react/icons'
import { matchParts } from '../combobox/combobox.match'
import { useSettled } from '../combobox/combobox.search'
import { SEARCH_LOADING } from '../combobox/combobox.types'
import type { CommandMenuCommand, CommandMenuGroup, CommandMenuMessages } from './command-menu.types'
import {
  commandClose,
  commandCloseIcon,
  commandCloseKey,
  commandDetail,
  commandEmpty,
  commandFooter,
  commandGroup,
  commandGroupLabel,
  commandHeader,
  commandHint,
  commandHit,
  commandInput,
  commandItem,
  commandItemIcon,
  commandItemLabel,
  commandKey,
  commandList,
  commandSearchIcon,
  commandSpinner,
} from './command-menu.variants'

interface CommandListProps {
  /** The groups on the screen: the commands that match. */
  groups: readonly CommandMenuGroup[]
  query: string
  onQuery: (query: string) => void
  loading: boolean
  messages: CommandMenuMessages
  inputRef: RefObject<HTMLInputElement | null>
  onRun: (command: CommandMenuCommand) => void
}

/** True 300 ms after the start of the load. Thus a fast answer shows no spinner (command-menu/loading). */
function useSlow(loading: boolean): boolean {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    if (!loading) return undefined
    const timer = setTimeout(() => setSlow(true), SEARCH_LOADING)
    return () => {
      clearTimeout(timer)
      setSlow(false)
    }
  }, [loading])
  return loading && slow
}

export function CommandList({ groups, query, onQuery, loading, messages, inputRef, onRun }: CommandListProps) {
  const text = query.trim()
  const slow = useSlow(loading)
  const items = useMemo(() => groups.map((group) => ({ label: group.label, items: group.commands })), [groups])
  const total = groups.reduce((sum, group) => sum + group.commands.length, 0)
  const none = total === 0 && text !== '' && !loading
  // command-menu/count and command-menu/loading: one live region tells the result after the user stops typing.
  const result = slow ? messages.loading : loading || text === '' ? '' : none ? messages.empty(text) : messages.count(total)
  const settled = useSettled(result)
  return (
    <Autocomplete.Root
      open
      inline
      items={items}
      filteredItems={items}
      // command-menu/keyboard: one command is always active, and the pointer can leave the list.
      autoHighlight="always"
      keepHighlight
      itemToStringValue={(command: CommandMenuCommand) => command.label}
      value={query}
      onValueChange={(next, { reason }) => {
        // A command that the user selects does not put its label into the input.
        if (reason === 'input-change' || reason === 'input-clear') onQuery(next)
      }}
    >
      <div data-part="header" className={commandHeader}>
        <span aria-hidden="true" data-part={slow ? 'spinner' : 'search-icon'} className={commandSearchIcon}>
          {slow ? <span className={commandSpinner} /> : <IconSearch />}
        </span>
        <Autocomplete.Input
          ref={inputRef}
          data-part="input"
          aria-label={messages.search}
          placeholder={messages.search}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="go"
          className={commandInput}
        />
        <Dialog.Close data-part="close" className={commandClose}>
          {/* The name is "Close Esc": a user of speech input can say the text that shows. */}
          <span className="sr-only">{messages.close}</span>{' '}
          <kbd data-part="key" className={commandCloseKey}>
            {messages.escapeKey}
          </kbd>
          <IconClose data-part="close-icon" className={commandCloseIcon} />
        </Dialog.Close>
      </div>
      <div role="status" data-part="status" className="sr-only">
        {settled}
      </div>
      {total === 0 && (none || slow) ? (
        // The live region above tells the text.
        <div data-part="empty" className={commandEmpty}>
          {none ? messages.empty(text) : messages.loading}
        </div>
      ) : null}
      <Autocomplete.List data-part="list" aria-label={messages.label} aria-busy={loading || undefined} hidden={total === 0} className={commandList}>
        {(group: { label: string; items: readonly CommandMenuCommand[] }) => (
          <Autocomplete.Group key={group.label} items={group.items} data-part="group" className={commandGroup}>
            <Autocomplete.GroupLabel data-part="group-label" className={commandGroupLabel}>
              {group.label}
            </Autocomplete.GroupLabel>
            <Autocomplete.Collection>
              {(command: CommandMenuCommand) => <CommandItem key={command.id} command={command} query={text} onRun={onRun} />}
            </Autocomplete.Collection>
          </Autocomplete.Group>
        )}
      </Autocomplete.List>
      {/* The footer is for the eyes: assistive technology tells the keys of a combobox itself. */}
      <div aria-hidden="true" data-part="footer" className={commandFooter}>
        <span className={commandHint}>
          <kbd className={commandKey}>{'\u2191'}</kbd>
          <kbd className={commandKey}>{'\u2193'}</kbd>
          {messages.move}
        </span>
        <span className={commandHint}>
          <kbd className={commandKey}>{messages.enterKey}</kbd>
          {messages.open}
        </span>
      </div>
    </Autocomplete.Root>
  )
}

function CommandItem({ command, query, onRun }: { command: CommandMenuCommand; query: string; onRun: (command: CommandMenuCommand) => void }) {
  return (
    <Autocomplete.Item
      value={command}
      onClick={() => onRun(command)}
      data-part="item"
      aria-keyshortcuts={command.shortcut}
      className={commandItem}
      // command-menu/role: the active option also has the selected state, thus each screen reader tells it.
      render={(props, state) => <div {...props} aria-selected={state.highlighted} />}
    >
      {command.icon ? (
        <span aria-hidden="true" data-part="icon" className={commandItemIcon}>
          {command.icon}
        </span>
      ) : null}
      {/* command-menu/direction: a text that starts with a number keeps its order, also in a different direction. */}
      <span data-part="label" className={commandItemLabel}>
        <bdi>
          {matchParts(command.label, query).map((part, index) =>
            part.hit ? (
              <b key={index} data-part="match" className={commandHit}>
                {part.text}
              </b>
            ) : (
              part.text
            ),
          )}
        </bdi>
      </span>
      {command.detail ? (
        <>
          {' '}
          <span data-part="detail" className={commandDetail}>
            <bdi>{command.detail}</bdi>
          </span>
        </>
      ) : null}
      {command.shortcut ? (
        <kbd aria-hidden="true" data-part="shortcut" className={commandKey}>
          {command.shortcut}
        </kbd>
      ) : null}
    </Autocomplete.Item>
  )
}
