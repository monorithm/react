// The Combobox of the language (contract: ir/contracts/combobox.json): a text field with a list of options that filters
// while the user types. Base UI Combobox gives the roles, the keys, the active option, the position, and the value for the
// form. The match, the search on a server, and the states of the list are in combobox.search.ts and combobox.options.tsx.
// At a width of less than 768 px, the field opens a full-screen search (combobox.popup.tsx).
import { Combobox as Base } from '@base-ui/react/combobox'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useControlRef } from '@monorithm/react/hooks/use-control-ref'
import { useFieldValue } from '@monorithm/react/hooks/use-field-value'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconChevron, IconClose, IconSearch } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { languageDirection } from '@monorithm/react/lib/language'
import { withMessages } from '@monorithm/react/lib/with-messages'
import { Tooltip } from '../tooltip/tooltip'
import { type ComboboxKeyEvent, composes, dataOf, firstResult, hasFocus, holdEnter, typedCharacter, useEarlyText, useFieldFocus, useOpenList } from './combobox.control'
import { ComboboxFrame, type ComboboxFieldProps } from './combobox.field'
import { ComboboxOptions } from './combobox.options'
import { axesOf, type ComboboxContainer, ComboboxPopup, ComboboxSearchBar, NO_AXES, useComboboxContainer } from './combobox.popup'
import { useComboboxContent } from './combobox.search'
import { type ComboboxGroup, type ComboboxMessages, comboboxMessages, type ComboboxOption, type ComboboxSearch } from './combobox.types'
import { comboboxBox, comboboxButton, comboboxChevron, comboboxInput, comboboxOwnName, comboboxOwnStart, comboboxSearchIcon, comboboxTrigger } from './combobox.variants'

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
  /**
   * The value of the selected option, or null for no selection. Give its option in `options` or in `suggestions`, also with
   * `search`: the field shows the name of the option. A value with no option stays, and the field shows the value.
   */
  value?: string | null
  /** The first value. A reset of the form brings it back (combobox/reset). */
  defaultValue?: string | null
  /** The autofill value, for example "country" or "address-level1". */
  autoComplete?: string
  /** Called at the change of the value, with the option. The moment select comes first (combobox/moment). A reset has no moment. */
  onValueChange?: (value: string | null, option: ComboboxOption | null) => void
}

export const sameOption = (a: ComboboxOption, b: ComboboxOption) => a?.value === b?.value
export const optionLabel = (option: ComboboxOption) => option?.label ?? ''
export const optionValue = (option: ComboboxOption) => option?.value ?? ''

export function Combobox(props: ComboboxProps) {
  const { options, suggestions, onValueChange, disabled, placeholder, onOpenChange } = props
  const required = props.required || undefined
  const messages = withMessages(comboboxMessages, props.messages)
  const emit = useMoment('combobox')
  const labelId = useId()
  const box = useRef<HTMLDivElement>(null)
  // The control is the input of the box, or the button that opens the full-screen search. The search has its own input.
  const control = useRef<HTMLElement>(null)
  const setControl = useControlRef(control, props.ref)
  const searchRef = useRef<HTMLInputElement>(null)
  const focus = useFieldFocus({ ...props, control })
  const [axes, setAxes] = useState(NO_AXES)
  const [open, toggle] = useOpenList({
    disabled,
    focus,
    onChange: (next) => {
      if (next) setAxes(axesOf(box.current, control.current))
      emit(next ? 'open' : 'close')
      onOpenChange?.(next)
    },
  })
  const container = useComboboxContainer(props.container, open)
  const screen = container === 'screen'
  // The text that the user typed since the list opened. At rest it is empty, and the list shows all the options.
  const [query, setQuery] = useState('')
  const content = useComboboxContent({ ...props, query, open })
  // The field keeps the last option that the user selected: the results of a search can be without it.
  const [picked, setPicked] = useState<ComboboxOption | null>(null)

  /**
   * The option of a value, with the newest name that the app gives. combobox/value: a value with no option stays, and the
   * field shows the value. An app can also give an empty text for no value.
   */
  const optionOf = (key: string | null, results: readonly ComboboxOption[] = []): ComboboxOption | null => {
    if (key === null) return null
    const all = [...results, ...(options ?? []), ...(suggestions ?? []).flatMap((group) => group.options), ...(picked ? [picked] : [])]
    return all.find((option) => option.value === key) ?? (key === '' ? null : { value: key, label: key })
  }
  const [value, setValue] = useFieldValue<string | null>(focus.root, {
    value: props.value,
    defaultValue: props.defaultValue,
    empty: null,
    onChange: (next) => onValueChange?.(next, optionOf(next, content.options)),
    form: props.form,
    onReset: () => {
      setText(rest)
      setQuery('')
    },
  })
  const selected = useMemo(() => optionOf(value), [value, picked, options, suggestions])

  // combobox/value: at rest, the input shows the name of the selected option. The full-screen search starts empty.
  const rest = screen ? '' : (selected?.label ?? '')
  const [text, setText] = useState(rest)
  // In the strict mode of React, each effect runs two times at the start: the second one must not remove an early text.
  const last = useRef({ rest, open })
  useEffect(() => {
    if (last.current.rest === rest && last.current.open === open) return
    last.current = { rest, open }
    if (!open) setText(rest)
  }, [rest, open])
  useEarlyText(control, rest, (input) => {
    // With no focus, the text has no selection: the name of the selected option comes back.
    if (!hasFocus(input)) return
    setText(input.value)
    setQuery(input.value)
    toggle(true)
  })

  const change = (next: ComboboxOption | null) => {
    if (next?.value === selected?.value) return
    setPicked(next)
    emit('select')
    setValue(next?.value ?? null)
  }
  const clear = () => {
    setText('')
    setQuery('')
    change(null)
    control.current?.focus()
  }

  /** combobox/screen: a key that types opens the full-screen search with that character. It never selects an option. */
  const onTriggerKeyDown = (event: ComboboxKeyEvent<HTMLButtonElement>) => {
    const character = typedCharacter(event)
    if (character === undefined || disabled) return
    // A second key can come before the search has the focus.
    setText(open ? text + character : character)
    setQuery(open ? query + character : character)
    toggle(true)
  }
  const onKeyDown = (event: ComboboxKeyEvent) => {
    if (holdEnter(event, open, content) || event.key !== 'Escape' || open || disabled) return
    // combobox/escape: the second Escape. Base UI does not see it while the list fades out: then it closes the container.
    event.preventBaseUIHandler()
    // In an input method, the key removes only the characters that are not complete.
    if (composes(event) || (text === '' && selected === null)) return
    event.preventDefault()
    event.stopPropagation()
    clear()
  }

  // combobox/language: the name of the selected option has its own language. A query has the language of the page.
  const lang = screen || text === selected?.label ? selected?.lang : undefined
  const dir = languageDirection(lang)

  const list = (
    <ComboboxOptions content={content} query={query} messages={messages} labelledBy={labelId} screen={screen} inputRef={screen ? searchRef : control} />
  )
  return (
    <ComboboxFrame {...props} mono="combobox" labelId={labelId} focus={focus} help={selected?.path ?? props.help}>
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
        name={focus.held ? undefined : props.name}
        autoComplete={props.autoComplete}
        form={props.form}
        disabled={focus.off}
        readOnly={focus.held}
        modal={screen}
        autoHighlight={firstResult(query)}
        loopFocus={false}
        open={open}
        onOpenChange={(next, details) => {
          // The list can open again while it fades out: then it has the query of the text that went away.
          if (next && details.reason !== 'input-change') setQuery('')
          toggle(next)
        }}
        // The query stays until the list is closed: thus its content does not change while it fades out.
        onOpenChangeComplete={(next) => {
          if (!next) setQuery('')
        }}
        inputValue={text}
        onInputValueChange={(next, details) => {
          setText(next)
          if (details.reason === 'input-change') setQuery(next)
        }}
        onValueChange={(next, details) => {
          // combobox/autofill: an autofill of the browser also cannot select a locked option.
          if (next?.locked === undefined) change(next)
          else details.cancel()
        }}
      >
        <Base.InputGroup ref={box} data-part="box" data-disabled={disabled ? '' : undefined} aria-labelledby={labelId} className={cx(comboboxBox, dir && comboboxOwnStart)}>
          <span aria-hidden="true" data-part="search-icon" className={comboboxSearchIcon}>
            <IconSearch />
          </span>
          {screen ? (
            <Base.Trigger
              {...dataOf(props)}
              ref={setControl}
              data-part="trigger"
              aria-disabled={focus.held || undefined}
              aria-describedby={props['aria-describedby']}
              aria-required={required}
              onKeyDown={onTriggerKeyDown}
              className={comboboxTrigger}
            >
              {selected && lang !== undefined ? (
                <bdi lang={lang} dir={dir} className={comboboxOwnName}>
                  {selected.label}
                </bdi>
              ) : (
                (selected?.label ?? placeholder ?? '\u00a0')
              )}
            </Base.Trigger>
          ) : (
            <Base.Input
              {...dataOf(props)}
              ref={setControl}
              data-part="input"
              aria-disabled={focus.held || undefined}
              aria-describedby={props['aria-describedby']}
              aria-required={required}
              placeholder={placeholder}
              lang={lang}
              dir={dir}
              onKeyDown={onKeyDown}
              // combobox/value: the name comes back also when the app keeps the value after a press on the clear button.
              onBlur={() => {
                if (!open) setText(rest)
              }}
              className={comboboxInput}
            />
          )}
          {!disabled && (screen ? selected !== null : text !== '') ? (
            <Tooltip label={messages.clear}>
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
            </Tooltip>
          ) : null}
          {screen ? (
            <span aria-hidden="true" data-part="open" className={comboboxChevron}>
              <IconChevron />
            </span>
          ) : (
            <Tooltip label={messages.open}>
              <Base.Trigger data-part="open" disabled={disabled} aria-label={messages.open} aria-labelledby={undefined} className={comboboxButton}>
                <IconChevron />
              </Base.Trigger>
            </Tooltip>
          )}
        </Base.InputGroup>
        <ComboboxPopup focus={focus} axes={axes} container={container} close={messages.close} labelledBy={screen ? labelId : undefined} inputRef={screen ? searchRef : undefined}>
          {screen ? (
            <ComboboxSearchBar
              inputRef={searchRef}
              labelledBy={labelId}
              placeholder={placeholder}
              onKeyDown={(event) => holdEnter(event, open, content)}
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
