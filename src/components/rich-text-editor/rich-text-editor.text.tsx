// The text box, the placeholder, the footer, and the announcements. The field and the full-screen editor use the same parts.
import { type HTMLAttributes, type Ref, useCallback, useLayoutEffect, useRef, useState } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { giveRef } from '@monorithm/react/lib/give-ref'
import type { EditorView, Engine } from './rich-text-editor.engine'
import { useStore } from './rich-text-editor.hooks'
import type { RichTextEditorMessages } from './rich-text-editor.messages'
import { BLOCKS, MARKS } from './rich-text-editor.types'
import { count as countPart, countOver, footers, placeholder as placeholderPart, textAreas, texts } from './rich-text-editor.variants'

export interface EditorTextProps extends HTMLAttributes<HTMLDivElement> {
  engine: Engine
  place: 'field' | 'screen'
  /** False: the user can only read and copy the text. */
  editable: boolean
  placeholder?: string
  ref?: Ref<HTMLDivElement>
}

/** The text box. Lexical owns its content. */
export function EditorText({ engine, place, editable, placeholder, ref, ...rest }: EditorTextProps) {
  const own = useRef<HTMLDivElement>(null)
  const setRef = useCallback(
    (element: HTMLDivElement) => {
      own.current = element
      return giveRef(ref, element)
    },
    [ref],
  )
  const blank = useStore(engine.view, (view) => view.blank)
  useLayoutEffect(() => engine.editor.setEditable(editable), [engine, editable])
  useLayoutEffect(() => (own.current ? engine.connect(own.current) : undefined), [engine])
  return (
    <div className={textAreas[place]}>
      <div
        {...rest}
        ref={setRef}
        // Prose gives its geometry to the text (rich-text-editor/look).
        data-mono="prose"
        data-part="text"
        contentEditable={editable}
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-placeholder={placeholder}
        className={texts[place]}
      />
      {blank && placeholder && editable ? (
        <div aria-hidden="true" data-part="placeholder" className={placeholderPart}>
          {placeholder}
        </div>
      ) : null}
    </div>
  )
}

/** The formats of the selection in words, for example "Bold, Paragraph". */
function namesOf({ on, active }: EditorView, messages: RichTextEditorMessages): string {
  if (!active) return ''
  const block = BLOCKS.find((name) => on.includes(name))
  return [...MARKS.filter((name) => on.includes(name)).map((name) => messages.formats[name]), block ? messages.formats[block] : messages.paragraph].join(', ')
}

export interface FooterProps {
  place: 'field' | 'screen'
  id: string
  messages: RichTextEditorMessages
  count: number
  limit?: number
  locale?: Intl.LocalesArgument
  names?: string
  disabled?: boolean
}

/** rich-text-editor/count, rich-text-editor/limit. */
export function Footer({ place, id, messages, count, limit, locale, names, disabled }: FooterProps) {
  const write = (value: number) => value.toLocaleString(locale)
  return (
    <div data-part="footer" aria-disabled={disabled || undefined} className={footers[place]}>
      {/* The buttons tell the formats to assistive technology. */}
      {names ? (
        <span aria-hidden="true" data-part="formats">
          {names}
        </span>
      ) : null}
      <span id={id} data-part="count" className={cx(countPart, limit !== undefined && count > limit && countOver)}>
        {/* A text that starts with a number has the direction of its words, also in a right-to-left page. */}
        <bdi>{messages.count(write(count), limit === undefined ? undefined : write(limit), count)}</bdi>
      </span>
    </div>
  )
}

export function EditorFooter({ engine, ...rest }: Omit<FooterProps, 'count' | 'names'> & { engine: Engine }) {
  const count = useStore(engine.view, (view) => view.count)
  const names = useStore(engine.view, (view) => namesOf(view, rest.messages))
  return <Footer {...rest} count={count} names={names} />
}

/**
 * rich-text-editor/announce and rich-text-editor/limit: a polite live region. It tells the last change of a format, and one
 * time that the text is longer than the limit.
 */
export function Announcer({ engine, messages, limit, locale }: { engine: Engine; messages: RichTextEditorMessages; limit?: number; locale?: Intl.LocalesArgument }) {
  const last = useStore(engine.changes, (changes) => changes.last)
  const count = useStore(engine.view, (view) => view.count)
  const over = limit !== undefined && count > limit ? count - limit : 0
  // The number stays as it was when the text went over the limit. If not, each key gives a new announcement.
  const [told, setTold] = useState(over)
  if (over > 0 !== told > 0) setTold(over)
  return (
    <div data-part="announcer" aria-live="polite" className="sr-only">
      {last ? <p key={last.id}>{(last.on ? messages.on : messages.off)(messages.formats[last.format])}</p> : null}
      {told > 0 ? <p key="limit">{messages.overLimit(told.toLocaleString(locale), told)}</p> : null}
    </div>
  )
}
