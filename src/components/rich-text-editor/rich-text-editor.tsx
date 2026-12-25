// The Rich text editor of the language (contract: ir/contracts/rich-text-editor.json). Lexical edits the text
// (rich-text-editor.engine.ts), and the value is Markdown with the eight formats of prose. From 768 px, the field has the
// toolbar at its top. On a phone, the field shows the text, and a tap opens the full-screen editor. The tokens and the
// geometry of the contract give the look (rich-text-editor.variants.ts, components.css).
import { type FocusEvent, type ReactNode, type Ref, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useErrorMoment } from '@monorithm/react/hooks/use-error-moment'
import { useFieldValue } from '@monorithm/react/hooks/use-field-value'
import { useFocusRef } from '@monorithm/react/hooks/use-focus-ref'
import { useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { media, useMediaQuery } from '@monorithm/react/hooks/use-media-query'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconError } from '@monorithm/react/icons'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { parseProse, Prose, proseLength } from '../prose'
import { fieldError, fieldGroup, fieldHelp, fieldLabel, fieldLabelText, fieldMessageIcon, fieldOptional } from '../text-field/text-field.variants'
import { useCaretInView } from './rich-text-editor.caret'
import { axesOf, NO_AXES, useClient, useEngine, useKeyboardHeight, useScrolls, useStore } from './rich-text-editor.hooks'
import { englishMessages, type RichTextEditorMessages } from './rich-text-editor.messages'
import { EditorScreen } from './rich-text-editor.screen'
import { SelectionMenu } from './rich-text-editor.selection'
import { Announcer, EditorFooter, EditorText, Footer } from './rich-text-editor.text'
import { EditorToolbar, focusToolbar, keepFocus } from './rich-text-editor.toolbar'
import type { RichTextEditorDetail } from './rich-text-editor.types'
import { box, openButton, placeholder as placeholderPart, preview, vars } from './rich-text-editor.variants'

export interface RichTextEditorProps {
  /** The name of the field. It shows above the box at all times (rich-text-editor/name). */
  label: string
  /** An optional field: the label ends with the word optional. A necessary field has no mark. */
  optional?: boolean
  /** The word optional in the language of the app. The default is "(optional)". */
  optionalLabel?: ReactNode
  /** One line of help below the box. */
  help?: ReactNode
  /**
   * An error from the app. It replaces the help text. While the user types, a new error waits until the focus leaves the field
   * (rich-text-editor/error).
   */
  error?: string
  disabled?: boolean
  /** The cause of the disabled state. It replaces the help text (rich-text-editor/disabled). */
  disabledReason?: ReactNode
  /** The user can select and copy the text, but cannot change it (rich-text-editor/read-only). */
  readOnly?: boolean
  /** A necessary field. Only assistive technology tells it. */
  required?: boolean
  /** The text as Markdown. The editor keeps only the eight formats (rich-text-editor/markdown). */
  value?: string
  /** The first text. A reset of the form brings it back (rich-text-editor/form). */
  defaultValue?: string
  /**
   * Called at each change of the text, with its count of characters. When the text is longer than the limit, make Save not
   * available (rich-text-editor/limit).
   */
  onValueChange?: (value: string, detail: RichTextEditorDetail) => void
  /** Called when the focus comes into the field. Its toolbar and its full-screen editor are parts of the field. */
  onFocus?: (event: FocusEvent<HTMLElement>) => void
  /** Called when the focus leaves the field. */
  onBlur?: (event: FocusEvent<HTMLElement>) => void
  /** A sample text in the empty box. */
  placeholder?: string
  /** The largest number of characters. The editor never cuts the text (rich-text-editor/no-cut). */
  limit?: number
  /** The form sends the Markdown under this name. */
  name?: string
  /** The id of the form, for a field that is outside its form. */
  form?: string
  /** The texts of the editor in the language of the app. */
  messages?: Partial<Omit<RichTextEditorMessages, 'formats'>> & { formats?: Partial<RichTextEditorMessages['formats']> }
  /** The locale of the numbers, for example "en-GB". The default is the locale of the platform. */
  locale?: Intl.LocalesArgument
  /** The id of the text box. On a phone, it is the id of the button that opens the editor. */
  id?: string
  /** The classes of the root: the label, the box, and the message. */
  className?: string
  'aria-describedby'?: string
  /** The control that takes the focus: the text box, or the button of a phone. */
  ref?: Ref<HTMLElement>
}

/** The text box, or the button that opens the full-screen editor. */
const controlOf = (root: HTMLElement | null): HTMLElement | null => root?.querySelector<HTMLElement>('[data-part="text"], [data-part="open"]') ?? null

/** True for an element of the field, and for an element of the More menu: the menu is in a portal, with the id of its button. */
function isInField(root: HTMLElement | null, target: EventTarget | null): boolean {
  if (!root || !(target instanceof Element)) return false
  const trigger = target.closest('[data-trigger]')?.getAttribute('data-trigger')
  return root.contains(target) || (trigger ? root.contains(root.ownerDocument.getElementById(trigger)) : false)
}

// The rest has the attributes data-* of the app.
export function RichTextEditor(props: RichTextEditorProps) {
  const { label, optional, optionalLabel = '(optional)', help, error, disabled = false, disabledReason, readOnly = false, required, ...more } = props
  const { value, defaultValue, onValueChange, onFocus, onBlur, placeholder, limit, name, form, messages: own, locale, id, className, ref, ...data } = more
  const { 'aria-describedby': description, ...rest } = data
  const messages = useMemo(() => ({ ...englishMessages, ...own, formats: { ...englishMessages.formats, ...own?.formats } }), [own])
  const emit = useMoment('rich-text-editor')
  const ids = useId()
  const [labelId, messageId, countId, leaveId] = [`${ids}label`, `${ids}message`, `${ids}count`, `${ids}leave`]
  const controlId = id ?? `${ids}control`
  const root = useRef<HTMLDivElement>(null)
  const toolbar = useRef<HTMLDivElement>(null)
  const focusScreen = useRef<(() => void) | null>(null)
  const closeMenu = useRef<(() => boolean) | null>(null)

  const lengthOf = (text: string) => proseLength(parseProse(text))
  const detailOf = (count: number): RichTextEditorDetail => ({ count, overLimit: limit !== undefined && count > limit })
  // The count comes with each change of the editor. After a reset of the form, the field counts the text.
  const counted = useRef<number | null>(null)
  const [text, setText] = useFieldValue(root, {
    value,
    defaultValue,
    empty: '',
    form,
    onChange: (next) => onValueChange?.(next, detailOf(counted.current ?? lengthOf(next))),
    onReset: () => engine.forget(),
  })
  const change = (next: string, count: number) => {
    counted.current = count
    setText(next)
    counted.current = null
  }

  // rich-text-editor/escape: after Escape, the Tab key goes past the text box to the next control of the page.
  const [left, setLeft] = useState(false)
  const engine = useEngine({
    text,
    onChange: change,
    onEscape: () => {
      if (closeMenu.current?.()) return
      setLeft(true)
      focusToolbar(toolbar.current)
    },
  })
  useLayoutEffect(() => engine.show(text), [engine, text])

  const [focused, setFocused] = useState(false)
  const [open, setOpen] = useState(false)
  const [axes, setAxes] = useState(NO_AXES)
  const isClient = useClient()
  // rich-text-editor/layout-change: the layout changes only when the user is not in the field.
  const isNarrow = useMediaQuery(media.belowTablet)
  const [narrow, setNarrow] = useState(isNarrow)
  if (narrow !== isNarrow && !focused && !open) setNarrow(isNarrow)
  const isPhone = isClient && narrow && !readOnly
  const isEditor = isClient && !isPhone
  const editable = !disabled && !readOnly
  // rich-text-editor/keyboard-toolbar.
  const keyboard = useKeyboardHeight()
  const [inText, setInText] = useState(false)
  const aboveKeyboard = inText && editable && keyboard > 0
  useCaretInView(engine, aboveKeyboard ? -keyboard : 0, aboveKeyboard ? toolbar : undefined)

  // rich-text-editor/error: a new error waits while the user types.
  const [shownError, setShownError] = useState(error)
  const nextError = error && focused && isEditor ? shownError : error
  if (nextError !== shownError) setShownError(nextError)
  const message = disabled ? undefined : shownError
  useErrorMoment(emit, Boolean(message) && !readOnly)
  const helpText = disabled && disabledReason ? disabledReason : help

  const control = () => controlOf(root.current)
  useFocusRef(ref, control)
  useKeptFocus(root, control)
  const scrolls = useScrolls(control, disabled && isEditor)

  const length = useMemo(() => (isEditor ? 0 : lengthOf(text)), [isEditor, text])
  const openScreen = () => {
    if (disabled) return
    setAxes(axesOf(root.current))
    emit('open')
    // rich-text-editor/screen-focus: a phone opens its keyboard only for a focus in the tap itself.
    flushSync(() => setOpen(true))
    focusScreen.current?.()
  }

  const hint = describedBy(description, Boolean(message || helpText) && messageId)
  const footer = { id: countId, place: 'field', messages, limit, locale, disabled } as const
  const over = useStore(engine.view, (view) => limit !== undefined && view.count > limit)
  const names = {
    ...rest,
    id: controlId,
    'aria-describedby': describedBy(hint, limit !== undefined && !readOnly && countId, isEditor && editable && leaveId),
  }

  return (
    <>
      <div
        ref={root}
        data-mono="rich-text-editor"
        // The toolbar and the text are one field. A page can have more than one editor: the group tells which one.
        role="group"
        aria-labelledby={labelId}
        className={cx(vars, fieldGroup, className)}
        onFocus={(event) => {
          if (focused) return
          setFocused(true)
          onFocus?.(event)
        }}
        onBlur={(event) => {
          if (open || isInField(root.current, event.relatedTarget)) return
          setFocused(false)
          setLeft(false)
          onBlur?.(event)
        }}
      >
        <label
          id={labelId}
          htmlFor={isPhone ? controlId : undefined}
          data-part="label"
          // rich-text-editor/name: a press moves the focus to the text. The text keeps a focus that it has.
          onMouseDown={keepFocus}
          onClick={() => (isEditor && editable ? engine.focus() : isEditor ? control()?.focus() : undefined)}
          className={fieldLabel}
        >
          <span className={fieldLabelText}>{label}</span>
          {optional ? (
            <>
              {' '}
              <span data-part="optional" className={fieldOptional}>
                {optionalLabel}
              </span>
            </>
          ) : null}
        </label>
        <div data-part="box" data-invalid={message ? '' : undefined} data-disabled={disabled ? '' : undefined} className={box}>
          {isPhone || readOnly ? null : (
            <EditorToolbar
              ref={toolbar}
              engine={engine}
              messages={messages}
              aboveKeyboard={aboveKeyboard}
              textId={controlId}
              inert={disabled}
              // The server does not know the width of the window.
              className={isClient ? undefined : 'max-mono-tablet:hidden'}
            />
          )}
          {isEditor ? (
            <EditorText
              {...names}
              engine={engine}
              place="field"
              editable={editable}
              placeholder={placeholder}
              // The user of a keyboard can go to a text to read it. A disabled text is a stop of Tab only when it scrolls.
              tabIndex={left || (disabled && !scrolls) ? -1 : 0}
              onFocus={() => {
                setInText(true)
                setLeft(false)
              }}
              onBlur={() => setInText(false)}
              aria-labelledby={labelId}
              aria-required={required || undefined}
              aria-invalid={message || over ? true : undefined}
              aria-readonly={readOnly || undefined}
              aria-disabled={disabled || undefined}
            />
          ) : (
            <div data-part="preview" className={preview}>
              {text ? <Prose markdown={text} /> : null}
              {!text && placeholder ? (
                <span aria-hidden="true" data-part="placeholder" className={placeholderPart}>
                  {placeholder}
                </span>
              ) : null}
            </div>
          )}
          {readOnly ? null : isEditor ? <EditorFooter {...footer} engine={engine} /> : <Footer {...footer} count={length} />}
          {isPhone ? (
            <button
              {...names}
              type="button"
              // With its default setting, Safari goes past a native button with no tabindex.
              tabIndex={0}
              data-part="open"
              aria-label={messages.edit(label)}
              aria-haspopup="dialog"
              // rich-text-editor/limit: on a phone, this button is the control of the field, and a form reads its state.
              aria-invalid={message || (limit !== undefined && length > limit) ? true : undefined}
              aria-disabled={disabled || undefined}
              onClick={openScreen}
              className={openButton}
            />
          ) : null}
        </div>
        {message ? (
          <div id={messageId} data-part="error" className={fieldError}>
            <span data-part="error-icon" className={fieldMessageIcon}>
              <IconError />
            </span>
            <span>{message}</span>
          </div>
        ) : helpText ? (
          <div id={messageId} data-part="help" className={fieldHelp}>
            {helpText}
          </div>
        ) : null}
        {isEditor && editable ? (
          <>
            <SelectionMenu engine={engine} messages={messages} close={closeMenu} />
            <Announcer engine={engine} messages={messages} limit={limit} locale={locale} />
            <span id={leaveId} hidden>
              {messages.leave}
            </span>
          </>
        ) : null}
        {name && !disabled ? <input type="hidden" name={name} form={form} value={text} /> : null}
      </div>
      {isClient ? (
        <EditorScreen
          open={open}
          text={text}
          label={label}
          messages={messages}
          axes={axes}
          limit={limit}
          locale={locale}
          placeholder={placeholder}
          required={required}
          aria-describedby={hint}
          invalid={Boolean(message)}
          focusRef={focusScreen}
          finalFocus={control}
          onClose={(next, count = 0) => {
            setOpen(false)
            setNarrow(isNarrow)
            if (next !== undefined) change(next, count)
          }}
        />
      ) : null}
    </>
  )
}
