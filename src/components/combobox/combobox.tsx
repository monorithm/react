// The Combobox of the language (contract: ir/contracts/combobox.json): a text field with a list of options that filters
// while the user types. Base UI Combobox gives the roles, the keys, the active option, the position, and the value for the
// form. The match, the search on a server, and the states of the list are in combobox.search.ts and combobox.options.tsx.
// At a width of less than 768 px, the field opens a full-screen search (combobox.popup.tsx).
import { Combobox as Base } from '@base-ui/react/combobox'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconChevron, IconClose, IconSearch } from '@monorithm/react/icons'
import { ComboboxFrame, type ComboboxFieldProps } from './combobox.field'
import { ComboboxOptions } from './combobox.options'
import { axesOf, type ComboboxContainer, ComboboxPopup, ComboboxSearchBar, NO_AXES, useComboboxContainer } from './combobox.popup'
import { useComboboxContent } from './combobox.search'
import { type ComboboxGroup, type ComboboxMessages, comboboxMessages, type ComboboxOption, type ComboboxSearch } from './combobox.types'
import { comboboxBox, comboboxButton, comboboxChevron, comboboxInput, comboboxSearchIcon, comboboxTrigger } from './combobox.variants'

/** The source of the options, for each field with a search list. */
export interface ComboboxSourceProps {
  /** The options. With `search`, these are the options that the field knows before the first search. */
  options?: readonly ComboboxOption[]
  /** The recent and the suggested options, in groups. They show before the user types (combobox/empty-query). */
  suggestions?: readonly ComboboxGroup[]
  /** A search on a server. It starts after the last key, and its signal stops an old search (combobox/loading). */
  search?: ComboboxSearch
  /** The app loads the options: the list shows the loading row. */
  loading?: boolean
  /** The app could not load the options: the list shows the error and the button that tries again (combobox/list-error). */
  failed?: boolean
  /** Called when the user tries again. */
  onRetry?: () => void
  /** The texts of the list. The defaults are English. */
  messages?: Partial<ComboboxMessages>
  /** The container of the list. With no value: a full-screen search at a width of less than 768 px, else a popover. */
  container?: ComboboxContainer
  /** The text of the empty input. */
  placeholder?: string
  /** Called when the list opens or closes. The moments open and close come first (combobox/moment). */
  onOpenChange?: (open: boolean) => void
}

export interface ComboboxProps extends ComboboxFieldProps, ComboboxSourceProps {
  /** The value of the selected option, or null for no selection. */
  value?: string | null
  defaultValue?: string | null
  /** Called at the change of the value, with the option. The moment select comes first (combobox/moment). */
  onValueChange?: (value: string | null, option: ComboboxOption | null) => void
}

export const sameOption = (a: ComboboxOption, b: ComboboxOption) => a?.value === b?.value
export const optionLabel = (option: ComboboxOption) => option?.label ?? ''
export const optionValue = (option: ComboboxOption) => option?.value ?? ''

export function Combobox(props: ComboboxProps) {
  const { options, suggestions, value: valueProp, defaultValue = null, onValueChange, disabled, placeholder, onOpenChange } = props
  const messages = { ...comboboxMessages, ...props.messages }
  const emit = useMoment('combobox')
  const labelId = useId()
  const container = useComboboxContainer(props.container)
  const screen = container === 'screen'
  const box = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [axes, setAxes] = useState(NO_AXES)
  // The text that the user typed since the list opened. At rest it is empty, and the list shows all the options.
  const [query, setQuery] = useState('')
  const content = useComboboxContent({ ...props, query, open })

  // The selected option. The field keeps the last one: the results of a search can be without it.
  const [inner, setInner] = useState<string | null>(defaultValue)
  const value = valueProp !== undefined ? valueProp : inner
  const [picked, setPicked] = useState<ComboboxOption | null>(null)
  const selected = useMemo(() => {
    if (value === null) return null
    if (picked?.value === value) return picked
    return [...(options ?? []), ...(suggestions ?? []).flatMap((group) => group.options)].find((option) => option.value === value) ?? null
  }, [value, picked, options, suggestions])

  // combobox/value: at rest, the input shows the name of the selected option. The full-screen search starts empty.
  const rest = screen ? '' : (selected?.label ?? '')
  const [text, setText] = useState(rest)
  useEffect(() => {
    if (!open) setText(rest)
  }, [rest, open])

  const change = (next: ComboboxOption | null) => {
    if ((next?.value ?? null) === value) return
    setPicked(next)
    setInner(next?.value ?? null)
    emit('select')
    onValueChange?.(next?.value ?? null, next)
  }
  const clear = () => {
    setText('')
    setQuery('')
    change(null)
    ;(screen ? triggerRef : inputRef).current?.focus()
  }
  /** combobox/list-error: Enter in the input also tries again. */
  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || !open || !content.failed) return
    ;(event as unknown as { preventBaseUIHandler: () => void }).preventBaseUIHandler()
    event.preventDefault()
    content.retry()
  }

  const toggle = (next: boolean) => {
    if (next === open) return
    if (next) setAxes(axesOf(box.current))
    setOpen(next)
    emit(next ? 'open' : 'close')
    onOpenChange?.(next)
  }
  /** combobox/screen: a key that types opens the full-screen search with that character. It never selects an option. */
  const onTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement> & { preventBaseUIHandler: () => void }) => {
    if (event.key.length !== 1 || event.key === ' ' || event.ctrlKey || event.metaKey || event.altKey) return
    event.preventBaseUIHandler()
    event.preventDefault()
    if (open) return
    setText(event.key)
    setQuery(event.key)
    toggle(true)
  }

  const list = (
    <ComboboxOptions content={content} query={query} messages={messages} labelledBy={labelId} screen={screen} inputRef={inputRef} />
  )
  return (
    <ComboboxFrame {...props} mono="combobox" labelId={labelId} help={selected?.path ?? props.help}>
      <Base.Root<ComboboxOption, false, ComboboxOption>
        // The two containers have different parts: a new root for each one.
        key={container}
        id={props.id}
        items={content.options}
        filter={null}
        value={selected}
        isItemEqualToValue={sameOption}
        itemToStringLabel={optionLabel}
        itemToStringValue={optionValue}
        name={props.name}
        form={props.form}
        required={props.required}
        disabled={disabled}
        modal={screen}
        autoHighlight
        loopFocus={false}
        open={open}
        onOpenChange={toggle}
        // The query stays until the list is closed: thus its content does not change while it fades out.
        onOpenChangeComplete={(next) => {
          if (!next) setQuery('')
        }}
        inputValue={text}
        onInputValueChange={(next, details) => {
          setText(next)
          if (details.reason === 'input-change') setQuery(next)
          else if (details.reason === 'escape-key') setQuery('')
        }}
        onValueChange={change}
      >
        <Base.InputGroup ref={box} data-part="box" aria-labelledby={labelId} className={comboboxBox}>
          <span aria-hidden="true" data-part="search-icon" className={comboboxSearchIcon}>
            <IconSearch />
          </span>
          {screen ? (
            <Base.Trigger ref={triggerRef} data-part="trigger" onKeyDown={onTriggerKeyDown} className={comboboxTrigger}>
              {selected?.label ?? placeholder ?? '\u00a0'}
            </Base.Trigger>
          ) : (
            <Base.Input ref={inputRef} data-part="input" placeholder={placeholder} onKeyDown={onKeyDown} className={comboboxInput} />
          )}
          {!disabled && (screen ? selected !== null : text !== '') ? (
            <button
              type="button"
              data-part="clear"
              aria-label={messages.clear}
              // combobox/keyboard: Tab goes from the input to the next field. Escape does the same as this button.
              tabIndex={screen ? undefined : -1}
              // The focus stays in the input: the list does not close and open again.
              onMouseDown={(event) => event.preventDefault()}
              onClick={clear}
              className={comboboxButton}
            >
              <IconClose />
            </button>
          ) : null}
          {screen ? (
            <span aria-hidden="true" data-part="open" className={comboboxChevron}>
              <IconChevron />
            </span>
          ) : (
            <Base.Trigger data-part="open" aria-label={messages.open} aria-labelledby={undefined} className={comboboxButton}>
              <IconChevron />
            </Base.Trigger>
          )}
        </Base.InputGroup>
        <ComboboxPopup axes={axes} container={container} labelledBy={screen ? labelId : undefined} inputRef={screen ? inputRef : undefined}>
          {screen ? (
            <ComboboxSearchBar
              inputRef={inputRef}
              labelledBy={labelId}
              placeholder={placeholder}
              onKeyDown={onKeyDown}
              close={messages.close}
              onClose={() => toggle(false)}
            />
          ) : null}
          {list}
        </ComboboxPopup>
      </Base.Root>
    </ComboboxFrame>
  )
}
