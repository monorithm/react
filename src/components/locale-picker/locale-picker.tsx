// The Locale picker of the language (contract: ir/contracts/locale-picker.json): the language of the text and the region of
// the formats are two choices, and a preview shows them together. The languages are a combobox with its list always in
// view. The region is a Select. locale-picker.locale.ts reads the names and the formats from Intl.
import { Combobox as Base } from '@base-ui/react/combobox'
import { type ReactNode, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useControlRef } from '@monorithm/react/hooks/use-control-ref'
import { useFieldValue } from '@monorithm/react/hooks/use-field-value'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconSearch } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { withMessages } from '@monorithm/react/lib/with-messages'
import { type ComboboxControlProps, composes, dataOf, firstResult, holdEnter, showItem, useEarlyText, useFieldFocus, useGroupFocus } from '../combobox/combobox.control'
import { ComboboxFrame } from '../combobox/combobox.field'
import { ComboboxOptions } from '../combobox/combobox.options'
import { useComboboxContent } from '../combobox/combobox.search'
import { LocaleText } from '../combobox/combobox.text'
import { type ComboboxMessages, comboboxMessages, type ComboboxOption } from '../combobox/combobox.types'
import { comboboxBox, comboboxInput, comboboxSearchIcon } from '../combobox/combobox.variants'
import { KeyValueList } from '../key-value-list'
import { Select } from '../select'
import {
  findLanguages,
  languageOptions,
  type LocalePickerChoice,
  type LocalePickerLanguage,
  localeSamples,
  localeTag,
  readTag,
  regionOptions,
  systemChoice,
  written,
} from './locale-picker.locale'
import { localeColumn, localeList, localePicker } from './locale-picker.variants'

/** The texts of the locale picker. The defaults are English: an app gives the texts in the current language. */
export interface LocalePickerMessages extends ComboboxMessages {
  /** The label of the languages. */
  language: ReactNode
  search: string
  /** The note of the language of the system. */
  system: string
  /** The label and the help text of the region (locale-picker/two-choices). */
  region: ReactNode
  regionHelp: ReactNode
  /** The name of the preview, and the names of its rows. */
  preview: string
  tag: string
  date: string
  time: string
  number: string
  amount: (currency: string) => string
  week: string
}

export const localePickerMessages: LocalePickerMessages = {
  ...comboboxMessages,
  count: (total) => (total === 0 ? 'No languages' : total === 1 ? '1 language' : `${total} languages`),
  empty: () => 'No language matches. Search by the name or by the code, for example de.',
  language: 'Language',
  search: 'Search for a language',
  system: 'Language of the system',
  region: 'Region of the formats',
  regionHelp: 'The region sets the formats. It does not change the language.',
  preview: 'Preview of the formats',
  tag: 'Locale tag, BCP 47',
  date: 'Date',
  time: 'Time',
  number: 'Number',
  amount: (currency) => `Amount in ${currency}`,
  week: 'Week starts',
}

export interface LocalePickerProps extends ComboboxControlProps {
  /** The languages that the app has: codes with no region, for example "de" or "zh-Hans". */
  languages: readonly (string | LocalePickerLanguage)[]
  /** The region codes that the user can select, for example "DE". */
  regions: readonly string[]
  /** The locale tag of the two choices: "en-DE" (locale-picker/value). */
  value?: string
  /**
   * The first locale tag. A reset of the form brings it back (locale-picker/reset). The default comes from the languages of
   * the system (locale-picker/system).
   */
  defaultValue?: string
  /** Called at the change of a choice, with the tag and its two parts. A reset has no moment. */
  onValueChange?: (value: string, choice: LocalePickerChoice) => void
  /**
   * The locale of the page, for the names. The default is the locale of the platform. Always give it when a server renders
   * the page: the locale of the server can be different.
   */
  locale?: Intl.LocalesArgument
  /** The languages of the system, the most important first. The default is the list of the browser. */
  systemLocales?: readonly string[]
  /** The ISO 4217 code of the currency of the prices, for the preview. The region does not change it. */
  currency?: string
  /** false: no preview (locale-picker/preview). */
  preview?: boolean
  /** The texts. The defaults are English. */
  messages?: Partial<LocalePickerMessages>
  disabled?: boolean
  /** The cause of the disabled state. It shows below the languages (locale-picker/disabled). */
  disabledReason?: ReactNode
  /** The form sends the tag under this name. */
  name?: string
  form?: string
  /** The id of the input of the languages. */
  id?: string
  /** The classes of the root. The id, the attributes data-*, and aria-describedby go to the input of the languages. */
  className?: string
}

const subscribe = (onChange: () => void) => {
  window.addEventListener('languagechange', onChange)
  return () => window.removeEventListener('languagechange', onChange)
}
/** The languages of the browser as one text. The server and the first render of the client do not know them. */
const useSystemLocales = () =>
  useSyncExternalStore(
    subscribe,
    () => navigator.languages.join(' '),
    () => '',
  )

const sameLanguage = (a: ComboboxOption, b: ComboboxOption) => a?.value === b?.value
const languageLabel = (option: ComboboxOption) => option?.label ?? ''

export function LocalePicker(props: LocalePickerProps) {
  const { regions, onValueChange, locale, currency, preview = true, disabled } = props
  const messages = withMessages(localePickerMessages, props.messages)
  const emit = useMoment('locale-picker')
  const labelId = useId()
  // The label finds the input by its id. In a list that is always in view, Base UI does not give the input the id of the label.
  const ownId = useId()
  const id = props.id ?? ownId
  const inputRef = useRef<HTMLElement>(null)
  const setInput = useControlRef(inputRef, props.ref)
  // locale-picker/field-focus: the languages and the region are one field for the app.
  const group = useGroupFocus(props)
  const focus = useFieldFocus({ ...group.of('language'), disabled, control: inputRef })
  const browser = useSystemLocales()

  const languages = props.languages.map((language) => (typeof language === 'string' ? { value: language } : language))
  const system = systemChoice(props.systemLocales ?? browser.split(' ').filter(Boolean), languages, regions)
  const [query, setQuery] = useState('')
  useEarlyText(inputRef, query, (input) => setQuery(input.value))
  /** The two choices of a tag. An empty text, or a text that is not a tag, is no value: the languages of the system. */
  const choiceOf = (value: string): LocalePickerChoice => {
    const read = readTag(value)
    return {
      language: read?.language ?? system.language ?? languages[0]?.value ?? 'en',
      region: read?.region ?? system.region ?? regions[0] ?? 'US',
    }
  }
  const [value, setValue] = useFieldValue<string>(focus.root, {
    value: props.value,
    defaultValue: props.defaultValue,
    empty: '',
    onChange: (next) => {
      const now = choiceOf(next)
      if (localeTag(now) !== tag) onValueChange?.(localeTag(now), now)
    },
    form: props.form,
    onReset: () => setQuery(''),
  })
  const choice = choiceOf(value)
  const tag = localeTag(choice)
  const change = (next: LocalePickerChoice) => setValue(localeTag(next))

  // The text of the languages is the key: an app can give a new array at each render.
  const page = locale === undefined ? undefined : String(locale)
  const key = JSON.stringify([languages, system.language, messages.system, page])
  const options = useMemo(() => languageOptions(languages, system.language, messages.system, locale), [key])
  const found = useMemo(() => (query.trim() === '' ? options : findLanguages(options, query)), [options, query])
  const content = useComboboxContent({ options: found, query: '', open: true })
  // locale-picker/value: "zh-TW" and "zh-Hant-TW" have the same language, thus the option "zh-Hant" is selected.
  const selected = options.find((option) => option.value === choice.language) ?? options.find((option) => written(option.value) === written(tag)) ?? null
  // locale-picker/list: the selected language is in view, also after the query goes away. Only the list scrolls.
  const list = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (query !== '') return
    // Base UI writes aria-selected after this effect. Thus the element comes from the place of the option in the list.
    const place = options.findIndex((option) => option === selected)
    showItem(list.current?.querySelector<HTMLElement>('[data-part="options"]'), list.current?.querySelectorAll('[role="option"]')[place])
  }, [query === '', selected?.value, options])
  // locale-picker/value: a region of the value that the app does not have stays, and the list shows it.
  const regionKey = [...new Set([...regions, choice.region])].join(' ')
  const places = useMemo(() => regionOptions(regionKey.split(' '), locale), [regionKey, page])

  return (
    <div data-mono="locale-picker" className={cx(localePicker, props.className)}>
      <ComboboxFrame mono="combobox" labelId={labelId} focus={focus} label={messages.language} disabled={disabled} disabledReason={props.disabledReason}>
        <Base.Root<ComboboxOption, false, ComboboxOption>
          // The list is in view with no open state. With one, Base UI scrolls the page to the selected language at the start.
          inline
          id={id}
          items={content.options}
          filter={null}
          value={selected}
          isItemEqualToValue={sameLanguage}
          itemToStringLabel={languageLabel}
          disabled={focus.off}
          readOnly={focus.held}
          autoHighlight={firstResult(query)}
          loopFocus={false}
          inputValue={query}
          // locale-picker/keyboard: a selection keeps the query. Only a key that types, and Escape, change it.
          onInputValueChange={(next, details) => {
            if (details.reason === 'input-change') setQuery(next)
          }}
          onValueChange={(next) => {
            if (!next || next.value === selected?.value) return
            emit('select')
            change({ ...choice, language: next.value })
          }}
        >
          <Base.InputGroup data-part="box" data-disabled={disabled ? '' : undefined} aria-labelledby={labelId} className={comboboxBox}>
            <span aria-hidden="true" data-part="search-icon" className={comboboxSearchIcon}>
              <IconSearch />
            </span>
            <Base.Input
              {...dataOf(props)}
              ref={setInput}
              id={id}
              data-part="input"
              aria-disabled={focus.held || undefined}
              aria-describedby={props['aria-describedby']}
              placeholder={messages.search}
              enterKeyHint="search"
              onKeyDown={(event) => {
                // locale-picker/keyboard: with no active option, Enter does not send the form.
                if (holdEnter(event, true, content) || event.key !== 'Escape') return
                event.preventBaseUIHandler()
                // With no query, Escape goes to the container, for example a dialog. In an input method, it removes only the
                // characters that are not complete.
                if (query === '' || composes(event)) return
                event.preventDefault()
                event.stopPropagation()
                setQuery('')
              }}
              className={comboboxInput}
            />
          </Base.InputGroup>
          <div ref={list} data-part="list" className={localeList}>
            <ComboboxOptions
              content={content}
              query={query}
              messages={messages}
              labelledBy={labelId}
              count={messages.count(content.options.length)}
              quiet={query.trim() === ''}
              inputRef={inputRef}
            />
          </div>
        </Base.Root>
      </ComboboxFrame>
      <div className={localeColumn}>
        <Select
          label={messages.region}
          help={messages.regionHelp}
          options={places}
          value={choice.region}
          // A reset of the form does not change the region here: the picker brings its own first value back.
          defaultValue={choice.region}
          disabled={disabled}
          {...group.of('region')}
          // The script of a language can come from the region. Thus the tag now has the language of the option.
          onValueChange={(next) => next && change({ language: selected?.value ?? choice.language, region: next })}
        />
        {preview ? <Preview tag={tag} currency={currency} messages={messages} /> : null}
      </div>
      {props.name ? <input type="hidden" name={props.name} form={props.form} value={tag} disabled={disabled} /> : null}
    </div>
  )
}

/** The formats of the two choices (locale-picker/preview). The values are in the selected language. */
function Preview({ tag, currency, messages }: { tag: string; currency?: string; messages: LocalePickerMessages }) {
  const samples = useMemo(() => localeSamples(tag, currency), [tag, currency])
  const sample = (id: string, label: string, text: string | undefined) => ({
    id,
    label,
    value: text === undefined ? null : <LocaleText lang={tag}>{text}</LocaleText>,
  })
  return (
    <div role="group" aria-label={messages.preview} data-part="preview">
      <KeyValueList
        items={[
          { id: 'tag', label: messages.tag, value: <span dir="ltr">{tag}</span>, strong: true },
          sample('date', messages.date, samples.date),
          sample('time', messages.time, samples.time),
          sample('number', messages.number, samples.number),
          ...(currency ? [sample('amount', messages.amount(currency), samples.amount)] : []),
          sample('week', messages.week, samples.week),
        ]}
      />
    </div>
  )
}
