// The content of the list (contract: ir/contracts/combobox.json): the number of results, the message, and the options.
// Base UI gives the listbox, the role option, the active option, and the press. It must be in a Combobox.Popup.
import { Combobox as Base } from '@base-ui/react/combobox'
import type { ReactNode, RefObject } from 'react'
import { IconCheck, IconLock } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { languageDirection } from '@monorithm/react/lib/language'
import { matchParts } from '@monorithm/react/lib/match'
import { Button } from '../button'
import { type ComboboxContent, useSettled } from './combobox.search'
import { LocaleText } from './combobox.text'
import type { ComboboxMessages, ComboboxOption } from './combobox.types'
import {
  comboboxCheck,
  comboboxCount,
  comboboxDetail,
  comboboxHeader,
  comboboxHidden,
  comboboxHit,
  comboboxList,
  comboboxListHeight,
  comboboxLock,
  comboboxMessage,
  comboboxMessageText,
  comboboxName,
  comboboxOption,
  comboboxOptionContent,
  comboboxOptionHeight,
  comboboxOptionText,
  comboboxPath,
  comboboxSpinner,
} from './combobox.variants'

export interface ComboboxOptionsProps {
  content: ComboboxContent
  query: string
  messages: ComboboxMessages
  /** The id of the label: the name of the listbox. */
  labelledBy?: string
  /** The name of the listbox when the label has no id. */
  label?: string
  /** The number above the options. With no value, the number of results. */
  count?: string
  /** A text that assistive technology must hear, for example a removed value. It comes before the number of results. */
  news?: string
  /** The live region tells nothing: a list that is always in view, before the user types. */
  quiet?: boolean
  /** The list takes the full height: the full-screen search. */
  screen?: boolean
  /** A mark at the start side of an option, for example a checkbox. */
  mark?: ReactNode
  /** The selected option has no check at the end side: the mark shows the state. */
  noCheck?: boolean
  /** The input of the list. It gets the focus again after a press on the button that tries again. */
  inputRef: RefObject<HTMLElement | null>
}

export function ComboboxOptions(props: ComboboxOptionsProps) {
  const { content, query, messages, screen } = props
  const text = query.trim()
  const path = content.options.some((option) => option.path)
  const none = text !== '' && !content.pending && !content.failed && content.options.length === 0
  /** The text in place of the options: what the user can do. */
  const advice = content.start ? messages.start : none ? messages.empty(text) : undefined
  const total = messages.count(content.options.length)
  // combobox/count: one live region tells the state of the list after the user stops typing.
  const state = content.failed ? messages.error : content.loading ? messages.loading : content.pending ? '' : (advice ?? total)
  const settled = useSettled(props.quiet ? '' : [props.news, state].filter(Boolean).join('. '))
  const count = props.count ?? (content.suggested || advice !== undefined || content.failed ? undefined : total)
  return (
    <>
      <div role="status" aria-live="polite" data-part="status" className={comboboxHidden}>
        {settled}
      </div>
      {count !== undefined ? (
        <div className={comboboxCount}>
          <div data-part="count" className={comboboxHeader}>
            {/* The number keeps its place before the noun, also when the language of the text is not the direction. */}
            <bdi>{count}</bdi>
          </div>
        </div>
      ) : null}
      {content.loading ? (
        <div data-part="loading" className={cx(comboboxMessage, 'text-mono-fg-2')}>
          <span aria-hidden="true" className={comboboxSpinner} />
          <span className={comboboxMessageText}>{messages.loading}</span>
        </div>
      ) : null}
      {content.failed ? (
        <div data-part="list-error" className={cx(comboboxMessage, 'text-mono-danger-text')}>
          <span className={comboboxMessageText}>{messages.error}</span>
          <Button
            size="sm"
            onClick={() => {
              content.retry()
              props.inputRef.current?.focus()
            }}
          >
            {messages.retry}
          </Button>
        </div>
      ) : null}
      {/* combobox/no-result: the live region above tells the text, thus this element is not a live region. */}
      <Base.Empty role="presentation" aria-live="off">
        {advice !== undefined ? (
          <div data-part={none ? 'empty' : 'start'} className={cx(comboboxMessage, 'text-mono-fg-2')}>
            <span className={comboboxMessageText}>{advice}</span>
          </div>
        ) : null}
      </Base.Empty>
      <Base.List
        data-part="options"
        aria-label={props.label}
        aria-labelledby={props.labelledBy}
        aria-busy={content.pending || undefined}
        className={cx(comboboxList, comboboxListHeight[screen ? 'screen' : path ? 'path' : 'plain'])}
      >
        {content.options.length === 0
          ? null
          : content.groups.map((group, index) =>
              group.label ? (
                <Base.Group key={index} data-part="group">
                  <Base.GroupLabel data-part="group-label" className={comboboxHeader}>
                    {group.label}
                  </Base.GroupLabel>
                  {group.options.map((option) => (
                    <Item key={option.value} option={option} query={content.suggested ? '' : text} mark={props.mark} noCheck={props.noCheck} />
                  ))}
                </Base.Group>
              ) : (
                group.options.map((option) => (
                  <Item key={`${index}-${option.value}`} option={option} query={content.suggested ? '' : text} mark={props.mark} noCheck={props.noCheck} />
                ))
              ),
            )}
      </Base.List>
    </>
  )
}

function Item({ option, query, mark, noCheck }: { option: ComboboxOption; query: string; mark?: ReactNode; noCheck?: boolean }) {
  const name = matchParts(option.label, query).map((part, index) =>
    part.hit ? (
      <b key={index} data-part="match" className={comboboxHit}>
        {part.text}
      </b>
    ) : (
      part.text
    ),
  )
  return (
    <Base.Item
      value={option}
      // combobox/locked: Base UI keeps a disabled option in the sequence of the arrow keys, and stops its selection.
      disabled={option.locked !== undefined}
      data-part="option"
      className={cx(comboboxOption, comboboxOptionHeight[option.path ? 'path' : 'plain'])}
    >
      {mark}
      <div className={comboboxOptionContent}>
        <div className={comboboxOptionText}>
          {/* The language is on the block: it selects the line height of the script (text/scripts). The bdi has the direction. */}
          <div data-part="name" lang={option.lang} className={comboboxName}>
            {option.lang === undefined ? name : query === '' ? <LocaleText dir={languageDirection(option.lang)}>{option.label}</LocaleText> : <bdi dir={languageDirection(option.lang)}>{name}</bdi>}
          </div>
          {option.path ? (
            <div data-part="path" className={comboboxPath}>
              {option.path}
            </div>
          ) : null}
        </div>
        {option.detail ? (
          <LocaleText data-part="detail" className={comboboxDetail}>
            {option.detail}
          </LocaleText>
        ) : null}
        {option.locked !== undefined ? (
          <div data-part="lock" className={comboboxLock}>
            <IconLock />
            {option.locked}
          </div>
        ) : null}
      </div>
      {noCheck ? null : (
        <Base.ItemIndicator data-part="check" className={comboboxCheck}>
          <IconCheck />
        </Base.ItemIndicator>
      )}
    </Base.Item>
  )
}
