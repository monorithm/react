// The Composer of the language (contract: ir/contracts/composer.json): one row with the field for a comment or a message, and
// the button Send. A hidden copy of the text gives the field its height. Thus the field grows in each browser, and also in the
// HTML of a server. The app gets the text in onSend.
import {
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  useEffect,
  useEffectEvent,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useEarlyText } from '@monorithm/react/hooks/use-early-text'
import { useErrorMoment } from '@monorithm/react/hooks/use-error-moment'
import { useFieldValue } from '@monorithm/react/hooks/use-field-value'
import { useHeldFocus } from '@monorithm/react/hooks/use-held-focus'
import { useMediaQuery } from '@monorithm/react/hooks/use-media-query'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconError, IconSend } from '@monorithm/react/icons'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { graphemes } from '@monorithm/react/lib/graphemes'
import { isEmpty } from '@monorithm/react/lib/is-empty'
import { withMessages } from '@monorithm/react/lib/with-messages'
import { IconButton } from '../icon-button'
import { Spinner } from '../progress'
import { fieldError, fieldHelp, fieldMessageIcon } from '../text-field/text-field.variants'
import { type ComposerMessages, ENGLISH } from './composer.messages'
import {
  composerCopy,
  composerCounter,
  composerField,
  composerInput,
  composerMessage,
  composerNote,
  composerNotes,
  composerRoot,
  composerRow,
  composerSend,
  composerSpinner,
} from './composer.variants'

export interface ComposerProps {
  /**
   * What the user writes, for example "Add a comment". It is the accessible name, and it shows in the empty field as the hint,
   * not above the field (composer/hint). Thus put the composer directly below or next to a title (composer/use).
   */
  label: string
  /** A different hint for the empty field, for example "Write to the shop". */
  placeholder?: string
  /**
   * The text, when the app keeps it. Set it to the text that onValueChange gives. Give the composer of each conversation its own
   * key: the end of a send then empties the correct text.
   */
  value?: string
  /** The first text. A reset of the form brings it back (composer/form). */
  defaultValue?: string
  /** Called at each change of the text, also when the composer empties the field after Send, and at a reset of the form. */
  onValueChange?: (value: string) => void
  /**
   * Called when the user sends the text. The text has no spaces and no empty lines at its start and at its end (composer/text).
   *
   * - With no promise, the field is empty immediately.
   * - With a promise, the text stays in the field until the promise resolves, and Send shows the activity (composer/sending). If
   *   the promise rejects, the text stays, and a message tells it (composer/failure). To tell the cause, also set error.
   * - If the composer can leave the page during the wait, for example with its sheet, keep it in a hidden Activity. A new
   *   composer does not know that the text goes out.
   */
  onSend: (text: string) => unknown
  /** An error of the app, for example the cause why it refuses the text. It stays until the app removes it (composer/error). */
  error?: ReactNode
  /** The number of lines that the field shows before its text scrolls. The default is 5 (composer/grow). */
  maxLines?: number
  /**
   * The limit of the count of characters, as the reader sees them: an emoji is one character. A counter shows near the limit. The
   * composer does not cut a longer text, but the user cannot send it (composer/limit).
   */
  limit?: number
  /** The locale of the numbers of the counter, for example "de". The default is the locale of the platform. */
  locale?: Intl.LocalesArgument
  /** The texts of the composer in the language of the app. The default is English. */
  messages?: Partial<ComposerMessages>
  disabled?: boolean
  /** The cause of the disabled state. It shows above the field, for example "Sign in to write a comment" (composer/disabled). */
  disabledReason?: ReactNode
  /** The form sends the text under this name. Enter and Send do not send the form (composer/form). */
  name?: string
  /** The id of the form, for a composer that is outside its form. */
  form?: string
  onFocus?: (event: FocusEvent<HTMLTextAreaElement>) => void
  onBlur?: (event: FocusEvent<HTMLTextAreaElement>) => void
  /** Called before the composer reads the key. After preventDefault(), Enter does not send, for example while a list of names is open. */
  onKeyDown?: (event: KeyboardEvent<HTMLTextAreaElement>) => void
  /** The id of the input. The data attributes and aria-describedby also go to the input. */
  id?: string
  /** The class names of the root. */
  className?: string
  'aria-describedby'?: string
  /** The input: ref.current.focus() moves the focus to it. */
  ref?: Ref<HTMLTextAreaElement>
}

/** The hidden copy has only the first part of a long text. No line of a field has more characters than this. */
const LINE = 500

/** The text that the user sent, and what happened to it. */
interface Sent {
  text: string
  state: 'sending' | 'sent' | 'failed'
}

const isPromise = (result: unknown): result is PromiseLike<unknown> => typeof (result as PromiseLike<unknown> | null | undefined)?.then === 'function'

export function Composer({
  label,
  placeholder = label,
  value,
  defaultValue,
  onValueChange,
  onSend,
  error,
  maxLines,
  limit,
  locale,
  messages,
  disabled = false,
  disabledReason,
  name,
  form,
  onFocus,
  onBlur,
  onKeyDown,
  id,
  className,
  'aria-describedby': description,
  ref,
  ...data
}: ComposerProps) {
  const emit = useMoment('composer')
  const texts = withMessages(ENGLISH, messages)
  const uid = useId()
  const inputId = id ?? uid
  const messageId = `${uid}-message`
  const counterId = `${uid}-counter`
  const root = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  useImperativeHandle(ref, () => input.current as HTMLTextAreaElement, [])

  const [last, setLast] = useState<Sent | null>(null)
  /** The text that goes out now. A reset of the form drops it. */
  const task = useRef<Sent | null>(null)
  const [text, setText] = useFieldValue(input, {
    value,
    defaultValue,
    empty: '',
    onChange: onValueChange,
    form,
    onReset: () => {
      task.current = null
      setLast(null)
    },
  })
  const clean = text.trim()
  // composer/sending: the app can put a different text in the field during the wait. The user can change and send that text.
  const sending = last?.state === 'sending' && last.text === text
  // composer/disabled: a field that becomes disabled while it has the focus is read-only until the blur.
  const { held, follow } = useHeldFocus(disabled, input)

  // The result of the last text goes away with the text, for a change of the user and for a change of the app.
  const [known, setKnown] = useState(text)
  if (text !== known) {
    setKnown(text)
    if ((last?.state === 'sent' && !known) || (last?.state === 'failed' && !clean)) setLast(null)
  }
  // composer/error: the app tells the cause of the failure. The general message does not come after it.
  if (last?.state === 'failed' && !isEmpty(error)) setLast(null)

  // composer/limit: the count of the characters that the reader sees. During a composition, it stays as it was before.
  const numbers = useMemo(() => new Intl.NumberFormat(locale), [locale])
  const [frozen, setFrozen] = useState<string | null>(null)
  const counted = frozen ?? text
  const from = disabled || limit === undefined ? undefined : Math.ceil(limit * 0.9)
  // A text has no more characters than code units, thus a short text needs no count.
  const count = from === undefined || counted.length < from ? 0 : graphemes(counted, locale)
  // The counter shows only when the limit is near.
  const near = from !== undefined && count >= from ? limit : undefined
  const over = near !== undefined && count > near ? count - near : 0
  // Assistive technology hears one time that the text is too long, and again at each Enter. The key gives a new element for it.
  const [told, setTold] = useState({ over: 0, key: 0 })
  if (over > 0 !== told.over > 0) setTold({ over, key: told.key + 1 })
  const tooLong = (amount: number) => texts.overLimit(numbers.format(amount), amount)

  const finish = useEffectEvent((sent: Sent, state: 'sent' | 'failed') => {
    if (task.current !== sent) return
    task.current = null
    // The field has a different text now: the composer does not remove it, and a message would not be about this text.
    if (text !== sent.text && clean) {
      setLast(null)
      return
    }
    setLast({ ...sent, state })
    // An app can empty the field at the start of the wait. composer/failure: then the text comes back.
    const next = state === 'sent' ? '' : sent.text
    if (text !== next) setText(next)
  })
  const send = () => {
    if (over) setTold({ over, key: told.key + 1 })
    if (disabled || sending || !clean || over) return
    emit('send')
    let answer: unknown
    try {
      answer = onSend(clean)
    } catch (cause) {
      // composer/failure: the user gets the message, and the developer gets the error.
      reportError(cause)
      answer = Promise.reject(cause)
    }
    const wait = isPromise(answer) ? answer : null
    const sent: Sent = { text, state: wait ? 'sending' : 'sent' }
    task.current = wait ? sent : null
    setLast(sent)
    if (!wait) setText('')
    // composer/focus-stays: the focus can be on the button.
    if (root.current?.contains(root.current.ownerDocument.activeElement)) input.current?.focus({ preventScroll: true })
    wait?.then(
      () => finish(sent, 'sent'),
      () => finish(sent, 'failed'),
    )
  }

  // composer/enter: Enter sends only when the main pointer is a mouse or a trackpad. An environment with no media queries has keys.
  const keys = useMediaQuery('(pointer: fine)', true)
  const press = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    onKeyDown?.(event)
    if (event.defaultPrevented || event.key !== 'Enter' || event.shiftKey || event.altKey) return
    // composer/composition: Safari sends the key after the end of the composition, with the code 229.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    if (!event.ctrlKey && !event.metaKey && !keys) return
    event.preventDefault()
    // A key that stays down does not send a second time.
    if (!event.repeat) send()
  }

  // composer/early-text: the text that the user typed in the HTML of the server is a change of the user.
  const early = useEarlyText(() => document.getElementById(inputId))
  const hydrated = useRef(false)
  const onHydrated = useEffectEvent(() => {
    if (early === null || hydrated.current) return
    hydrated.current = true
    // The browser can write a text in a different form, for example with one type of new line.
    const server = input.current?.cloneNode() as HTMLTextAreaElement
    server.value = text
    if (early !== server.value) setText(early)
  })
  useLayoutEffect(() => {
    onHydrated()
  }, [])

  // composer/grow: the height of the area in view, for example above the keyboard of a phone. A zoom with two fingers does not
  // change it.
  useEffect(() => {
    const view = window.visualViewport
    if (!view) return
    const write = () => root.current?.style.setProperty('--composer-view', `${Math.round(view.height * view.scale)}px`)
    write()
    view.addEventListener('resize', write)
    return () => view.removeEventListener('resize', write)
  }, [])

  const failure = last?.state === 'failed' && clean ? texts.failed : null
  // composer/disabled: a disabled composer shows its cause and no error. composer/failure: no error shows while the text goes out
  // again. A second failure is then a new text for a screen reader, and a new moment.
  const problem = disabled || sending ? null : isEmpty(error) ? failure : error
  const invalid = !isEmpty(problem)
  useErrorMoment(emit, invalid)
  const reason = disabled && !isEmpty(disabledReason) ? disabledReason : null

  const lines = maxLines === undefined ? undefined : Math.max(1, maxLines)

  return (
    <div
      ref={root}
      data-mono="composer"
      className={cx(composerRoot, className)}
      style={lines === undefined ? undefined : ({ '--composer-text': `calc(${lines} * var(--mono-line-height-body))` } as CSSProperties)}
    >
      <div data-part="notes" className={composerNotes}>
        <div className={composerMessage}>
          {/* composer/failure: the focus stays in the field, thus assistive technology does not read its description again. The
              region is always there: a screen reader then hears each new text in it. */}
          <div role="alert">
            {invalid ? (
              <div id={messageId} data-part="error" className={cx(fieldError, composerNote)}>
                <span data-part="error-icon" className={fieldMessageIcon}>
                  <IconError />
                </span>
                <span className="min-w-0 wrap-anywhere">{problem}</span>
              </div>
            ) : null}
          </div>
          {/* composer/disabled: the composer can become disabled while the user writes. */}
          <div role="status">
            {reason !== null ? (
              <div id={messageId} data-part="help" className={cx(fieldHelp, composerNote)}>
                {reason}
              </div>
            ) : null}
          </div>
        </div>
        {near === undefined ? null : (
          <span id={counterId} data-part="counter" data-over={over > 0 || undefined} className={composerCounter}>
            <span aria-hidden="true">
              {numbers.format(count)} / {numbers.format(near)}
            </span>
            <span className="sr-only">{texts.counter(numbers.format(count), numbers.format(near))}</span>
          </span>
        )}
      </div>
      <div data-part="row" className={composerRow}>
        <div data-part="field" data-invalid={invalid || over > 0 || undefined} data-disabled={disabled || undefined} className={composerField}>
          {/* composer/grow: the last character gives a height to the empty line after a new line. */}
          <span aria-hidden="true" data-part="copy" className={composerCopy}>
            {text.slice(0, LINE * Math.max(10, lines ?? 0)) || placeholder}
            {'\u200b'}
          </span>
          <textarea
            {...data}
            ref={input}
            id={inputId}
            data-part="input"
            data-disabled={disabled || undefined}
            rows={1}
            aria-label={label}
            aria-describedby={describedBy((invalid || reason !== null) && messageId, near !== undefined && counterId, description)}
            // composer/failure: a text that did not go out is correct.
            aria-invalid={(invalid && !isEmpty(error)) || over > 0 || undefined}
            placeholder={placeholder}
            value={text}
            // composer/direction: the text has its own direction. An empty field has the direction of the layout, for its hint.
            dir={text ? 'auto' : undefined}
            autoCapitalize="sentences"
            enterKeyHint="enter"
            // composer/disabled: a read-only input sends its value with the form, and a disabled input does not.
            name={held ? undefined : name}
            form={form}
            disabled={disabled && !held}
            readOnly={held}
            aria-disabled={held || undefined}
            // composer/sending: some phones close the keyboard for an input with the attribute readonly. Thus the composer refuses
            // each change, and React puts the text back.
            aria-readonly={(sending && !held) || undefined}
            onChange={(event) => {
              if (!sending) setText(event.target.value)
            }}
            onFocus={(event) => {
              follow(event)
              onFocus?.(event)
            }}
            onBlur={(event) => {
              follow(event)
              onBlur?.(event)
            }}
            onKeyDown={press}
            onCompositionStart={() => setFrozen(text)}
            onCompositionEnd={() => setFrozen(null)}
            className={composerInput}
          />
        </div>
        {/* composer/focus-stays: a press on Send does not take the focus from the field. Thus the keyboard of a phone stays open. */}
        <span className={composerSend} onMouseDown={(event) => event.preventDefault()}>
          <IconButton
            data-part="send"
            variant="primary"
            label={texts.send}
            icon={<IconSend />}
            // composer/sending: while the text goes out, the button keeps its look.
            data-loading={sending || undefined}
            aria-busy={sending || undefined}
            disabled={disabled || sending || !clean || over > 0}
            disabledReason={disabled ? undefined : sending ? texts.sending : over ? tooLong(over) : texts.empty}
            aria-describedby={reason !== null ? messageId : undefined}
            onClick={send}
          />
          {sending ? (
            <span className={composerSpinner}>
              <Spinner label={texts.sending} />
            </span>
          ) : null}
        </span>
      </div>
      <span role="status" data-part="announcer" className="sr-only">
        {told.over ? <span key={told.key}>{tooLong(told.over)}</span> : last?.state === 'sent' && !text ? texts.sent : null}
      </span>
    </div>
  )
}
