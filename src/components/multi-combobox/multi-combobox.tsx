// The Multi-combobox of the language (contract: ir/contracts/multi-combobox.json): a combobox for more than one value. Each
// selected value is a chip in the field, and the list stays open after a selection. The list, the match, the search on a
// server, and the full-screen search are parts of the combobox (../combobox).
import { Combobox as Base } from '@base-ui/react/combobox'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { useId, useMemo, useRef, useState } from 'react'
import { useControlRef } from '@monorithm/react/hooks/use-control-ref'
import { useFieldValue } from '@monorithm/react/hooks/use-field-value'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconCheck, IconChevron, IconClose } from '@monorithm/react/icons'
import { describedBy } from '@monorithm/react/lib/cx'
import { withMessages } from '@monorithm/react/lib/with-messages'
import { Button } from '../button'
import { type ComboboxSourceProps, optionLabel, optionValue, sameOption } from '../combobox/combobox'
import { type ComboboxKeyEvent, composes, dataOf, firstResult, hasFocus, holdEnter, typedCharacter, useEarlyText, useFieldFocus, useOpenList, useSame } from '../combobox/combobox.control'
import { ComboboxFrame, type ComboboxFieldProps } from '../combobox/combobox.field'
import { ComboboxOptions } from '../combobox/combobox.options'
import { axesOf, ComboboxPopup, ComboboxSearchBar, directionOf, NO_AXES, useComboboxContainer } from '../combobox/combobox.popup'
import { useComboboxContent } from '../combobox/combobox.search'
import { type ComboboxMessages, comboboxMessages, type ComboboxOption } from '../combobox/combobox.types'
import { comboboxButton, comboboxChevron, comboboxHidden } from '../combobox/combobox.variants'
import { Tooltip } from '../tooltip/tooltip'
import {
  multiBox,
  multiCheckbox,
  multiChip,
  multiChipName,
  multiChipPlain,
  multiChips,
  multiEnd,
  multiInput,
  multiRemove,
  multiTrigger,
  multiVars,
} from './multi-combobox.variants'

/** The texts of the Multi-combobox. The defaults are English. */
export interface MultiComboboxMessages extends ComboboxMessages {
  /** The number of the selected values, above the options. The total is not known in a search on a server. */
  selected: (count: number, total: number | null) => string
  /** The number of the values with no chip: "+ 2 more" (multi-combobox/more). */
  more: (count: number) => string
  /** The names of all the values, for assistive technology (multi-combobox/more). */
  summary: (names: readonly string[]) => string
  /** The name of the remove button of a chip (multi-combobox/remove). */
  remove: (name: string) => string
  /** The news for assistive technology when a value is added or removed (multi-combobox/count). */
  added: (name: string) => string
  removed: (name: string) => string
  /** The button that closes the full-screen search (multi-combobox/screen). */
  done: string
}

const defaults: MultiComboboxMessages = {
  ...comboboxMessages,
  selected: (count, total) => (total === null ? `${count} selected` : `${count} of ${total} selected`),
  more: (count) => `+ ${count} more`,
  summary: (names) => (names.length === 0 ? 'Nothing selected' : `${names.length} selected: ${names.join(', ')}`),
  remove: (name) => `Remove ${name}`,
  added: (name) => `${name} added`,
  removed: (name) => `${name} removed`,
  done: 'Done',
}

export interface MultiComboboxProps extends ComboboxFieldProps, Omit<ComboboxSourceProps, 'messages'> {
  /**
   * The values of the selected options, in the sequence of the selection. Give their options in `options` or in
   * `suggestions`, also with `search`: a chip shows the name of its option. A value with no option shows the value.
   */
  value?: readonly string[]
  /** The first values. A reset of the form brings them back (multi-combobox/reset). */
  defaultValue?: readonly string[]
  /** Called when a value is added or removed. The moment select comes first (multi-combobox/moment). A reset has no moment. */
  onValueChange?: (value: string[], options: ComboboxOption[]) => void
  /** The number of chips in the box. The other values show as a number. The default is 3 (multi-combobox/more). */
  maxChips?: number
  /** The texts. The defaults are English. */
  messages?: Partial<MultiComboboxMessages>
}

const NONE: readonly string[] = []

export function MultiCombobox(props: MultiComboboxProps) {
  const { options, suggestions, onValueChange, disabled, placeholder, maxChips = 3 } = props
  const messages = withMessages(defaults, props.messages)
  const required = props.required || undefined
  const emit = useMoment('multi-combobox')
  const labelId = useId()
  const summaryId = useId()
  const box = useRef<HTMLDivElement>(null)
  // The control is the input of the box, or the button that opens the full-screen search. The search has its own input.
  const control = useRef<HTMLElement>(null)
  const setControl = useControlRef(control, props.ref)
  const searchRef = useRef<HTMLInputElement>(null)
  // multi-combobox/disabled-focus: when a chip goes away with the focus, the control gets the focus.
  const focus = useFieldFocus({ ...props, control })
  /** multi-combobox/stay-open: the next key replaces the query. */
  const selectQuery = () => ((screen ? searchRef.current : control.current) as HTMLInputElement | null)?.select()
  const [axes, setAxes] = useState(NO_AXES)
  // multi-combobox/direction: Base UI reads the direction of the arrow keys from its context.
  const [dir, setDir] = useState(NO_AXES.dir)
  const [open, toggle] = useOpenList({
    disabled,
    focus,
    onChange: (next) => {
      if (next) setAxes(axesOf(box.current, control.current))
      emit(next ? 'open' : 'close')
      props.onOpenChange?.(next)
    },
  })
  const container = useComboboxContainer(props.container, open)
  const screen = container === 'screen'
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')
  useEarlyText(control, text, (input) => {
    if (!hasFocus(input)) return
    setText(input.value)
    setQuery(input.value)
    toggle(true)
  })
  const [news, setNews] = useState('')
  // Escape closed the list: the text stays, and a second Escape removes it (multi-combobox/keyboard).
  const escaped = useRef(false)
  const content = useComboboxContent({ ...props, query, open })

  const [values, setValues] = useFieldValue<readonly string[]>(focus.root, {
    value: useSame(props.value),
    defaultValue: props.defaultValue,
    empty: NONE,
    onChange: (next) => {
      // A new array can have the same values.
      if (next.length !== values.length || next.some((value, index) => value !== values[index])) onValueChange?.([...next], optionsOf(next))
    },
    form: props.form,
    onReset: () => {
      setText('')
      setQuery('')
      setNews('')
    },
  })
  // The options that the user selected: the results of a search can be without them.
  const [picked, setPicked] = useState<ReadonlyMap<string, ComboboxOption>>(new Map())
  /**
   * The options of the values, with the newest names that the app gives: the last option of a value wins. combobox/value: a
   * value with no option stays, and its chip shows the value.
   */
  const optionsOf = (keys: readonly string[]): ComboboxOption[] => {
    const all = [...picked.values(), ...content.options, ...(suggestions ?? []).flatMap((group) => group.options), ...(options ?? [])]
    const known = new Map(all.map((option) => [option.value, option]))
    return keys.map((key) => known.get(key) ?? { value: key, label: key })
  }
  const selected = useMemo(() => optionsOf(values), [values, picked, options, suggestions])

  const change = (next: ComboboxOption[]) => {
    const added = next.find((option) => !values.includes(option.value))
    const removed = selected.find((option) => !next.some((other) => other.value === option.value))
    if (!added && !removed) return
    setPicked(new Map(next.map((option) => [option.value, option])))
    setNews(added ? messages.added(added.label) : removed ? messages.removed(removed.label) : '')
    emit('select')
    setValues(next.map(optionValue))
  }
  const onKeyDown = (event: ComboboxKeyEvent) => {
    if (disabled || holdEnter(event, open, content)) return
    if (event.key === 'Backspace' && text === '' && selected.length > 0) {
      // multi-combobox/backspace: the last value, also when it has no chip. Base UI removes the last chip.
      event.preventBaseUIHandler()
      // The key removes only text when the user holds it, and when it corrects a character that is not complete.
      if (event.repeat || composes(event)) return
      event.preventDefault()
      change(selected.slice(0, -1))
    } else if (event.key === 'Escape' && !open) {
      // multi-combobox/keyboard: the second Escape removes the text. Base UI also removes the values.
      event.preventBaseUIHandler()
      if (text === '' || composes(event)) return
      event.preventDefault()
      event.stopPropagation()
      setText('')
      setQuery('')
    }
  }
  /** multi-combobox/screen: a key that types opens the full-screen search with that character. */
  const onTriggerKeyDown = (event: ComboboxKeyEvent<HTMLButtonElement>) => {
    const character = typedCharacter(event)
    if (character === undefined || disabled) return
    // A second key can come before the search has the focus.
    setText(open ? text + character : character)
    setQuery(open ? query + character : character)
    toggle(true)
  }

  const chips = selected.slice(0, maxChips)
  const rest = selected.length - chips.length
  const total = props.search ? null : (options?.length ?? 0)
  const empty = selected.length === 0
  const description = describedBy(props['aria-describedby'], summaryId)

  return (
    <ComboboxFrame {...props} mono="multi-combobox" vars={multiVars} labelId={labelId} focus={focus}>
      <Base.Root<ComboboxOption, true, ComboboxOption>
        key={container}
        multiple
        id={props.id}
        items={content.options}
        filter={null}
        value={selected}
        isItemEqualToValue={sameOption}
        itemToStringLabel={optionLabel}
        itemToStringValue={optionValue}
        name={focus.held ? undefined : props.name}
        form={props.form}
        disabled={focus.off}
        readOnly={focus.held}
        modal={screen}
        autoHighlight={firstResult(query)}
        loopFocus={false}
        open={open}
        onOpenChange={(next, details) => {
          // multi-combobox/stay-open: the list stays open after a selection, and the next key replaces the query.
          if (!next && details.reason === 'item-press') {
            details.cancel()
            selectQuery()
            return
          }
          escaped.current = details.reason === 'escape-key'
          // After Escape, the text stays: the list opens again with the options of the text.
          if (next && details.reason !== 'input-change') setQuery(text)
          toggle(next)
        }}
        onOpenChangeComplete={(next) => {
          if (!next) setQuery('')
        }}
        inputValue={text}
        onInputValueChange={(next, details) => {
          if (details.reason === 'input-clear' && (details.isItemPress || escaped.current)) {
            details.cancel()
            if (details.isItemPress) selectQuery()
            return
          }
          setText(next)
          if (details.reason !== 'input-change') return
          setQuery(next)
          setNews('')
        }}
        onValueChange={(next, details) => {
          change(next)
          // The remove button goes away with its chip: the focus goes to the field (multi-combobox/remove).
          if (screen && details.reason === 'chip-remove-press') control.current?.focus()
        }}
      >
        <DirectionProvider direction={dir}>
          <Base.InputGroup
            ref={box}
            data-part="box"
            data-disabled={disabled ? '' : undefined}
            aria-labelledby={labelId}
            onFocus={(event) => setDir(directionOf(event.currentTarget))}
            className={multiBox}
          >
            <Base.Chips data-part="chips" aria-labelledby={empty ? undefined : labelId} className={multiChips}>
              {chips.map((option) =>
                disabled ? (
                  <span key={option.value} data-part="chip" className={multiChipPlain}>
                    <span lang={option.lang} className={multiChipName}>{option.label}</span>
                  </span>
                ) : (
                  <Base.Chip key={option.value} data-part="chip" aria-label={option.label} role="group" className={multiChip}>
                    <span lang={option.lang} className={multiChipName}>{option.label}</span>
                    <Tooltip label={messages.remove(option.label)}>
                      <Base.ChipRemove data-part="remove" aria-label={messages.remove(option.label)} className={multiRemove}>
                        <IconClose />
                      </Base.ChipRemove>
                    </Tooltip>
                  </Base.Chip>
                ),
              )}
              {rest > 0 ? (
                <span data-part="more" className={multiChipPlain}>
                  <bdi className={multiChipName}>{messages.more(rest)}</bdi>
                </span>
              ) : null}
              {screen ? (
                <Base.Trigger
                  {...dataOf(props)}
                  ref={setControl}
                  data-part="trigger"
                  aria-disabled={focus.held || undefined}
                  aria-describedby={description}
                  aria-required={required}
                  onKeyDown={onTriggerKeyDown}
                  className={multiTrigger}
                >
                  {empty && placeholder ? placeholder : '\u00a0'}
                </Base.Trigger>
              ) : (
                <Base.Input
                  {...dataOf(props)}
                  ref={setControl}
                  data-part="input"
                  aria-disabled={focus.held || undefined}
                  aria-describedby={description}
                  aria-required={required}
                  placeholder={empty ? placeholder : undefined}
                  onKeyDown={onKeyDown}
                  onBlur={() => {
                    escaped.current = false
                    if (!open) setText('')
                  }}
                  className={multiInput}
                />
              )}
            </Base.Chips>
            <span className={multiEnd}>
              {screen ? (
                <span aria-hidden="true" data-part="open" className={comboboxChevron}>
                  <IconChevron />
                </span>
              ) : (
                <span data-mono="combobox" className="contents">
                  <Tooltip label={messages.open}>
                    <Base.Trigger data-part="open" disabled={disabled} aria-label={messages.open} aria-labelledby={undefined} className={comboboxButton}>
                      <IconChevron />
                    </Base.Trigger>
                  </Tooltip>
                </span>
              )}
            </span>
            <span id={summaryId} data-part="summary" className={comboboxHidden}>
              {messages.summary(selected.map(optionLabel))}
            </span>
            <span role="status" aria-live="polite" data-part="news" className={comboboxHidden}>
              {screen && open ? '' : news}
            </span>
          </Base.InputGroup>
        </DirectionProvider>
        {/* A form gets nothing from a field with no value. This control tells the form which field has the name (data-empty). */}
        {props.name && (empty || focus.held) ? <input type="hidden" name={props.name} form={props.form} disabled data-empty={props.disabled ? undefined : ''} /> : null}
        <ComboboxPopup focus={focus} axes={axes} container={container} close={messages.close} labelledBy={screen ? labelId : undefined} inputRef={screen ? searchRef : undefined}>
          {screen ? (
            <ComboboxSearchBar
              inputRef={searchRef}
              labelledBy={labelId}
              placeholder={placeholder}
              onKeyDown={onKeyDown}
              end={
                <Button variant="ghost" onClick={() => toggle(false)}>
                  {messages.done}
                </Button>
              }
            />
          ) : null}
          <ComboboxOptions
            content={content}
            query={query}
            messages={messages}
            labelledBy={labelId}
            screen={screen}
            inputRef={screen ? searchRef : control}
            count={content.failed || content.suggested ? undefined : messages.selected(selected.length, total)}
            news={screen ? news : undefined}
            noCheck
            mark={
              <span aria-hidden="true" data-mono="multi-combobox" data-part="checkbox" className={multiCheckbox}>
                <IconCheck />
              </span>
            }
          />
        </ComboboxPopup>
      </Base.Root>
    </ComboboxFrame>
  )
}
