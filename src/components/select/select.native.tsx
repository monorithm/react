// The native mode of the Select (contract: ir/contracts/select.json, select/system-picker). On a phone, a native
// <select> opens the picker of the system. The trigger keeps the look of the language, and the field keeps the same
// label, help text, error, and form value as the list mode (select/surfaces).
import { useEffect, useId, useRef } from 'react'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { useMediaQuery } from '@monorithm/react/hooks/use-media-query'
import { languageDirection } from '@monorithm/react/lib/language'
import type { Moment } from '@monorithm/react/lib/moments'
import { IconChevron } from '@monorithm/react/icons'
import type { SelectProps } from './select'
import { SelectLabelText, SelectMessage } from './select.field'
import type { SelectState } from './select.state'
import { selectChevron, selectField, selectLabel, selectNativeChevron, selectNativeEnd, selectNativeOwnStart, selectTrigger } from './select.variants'

/** The media of a phone: touch is the primary input, and the device has no hover. */
export const PHONE_MEDIA = '(hover: none) and (pointer: coarse)'

/**
 * True on a phone (select/system-picker). The server and the first render of the client give false. Thus the
 * hydration matches, and a phone then changes to the native select.
 */
export const useSystemPicker = (): boolean => useMediaQuery(PHONE_MEDIA)

// The keys that open the picker of a native select.
const opens = (key: string, alt: boolean) => key === ' ' || key === 'F4' || (alt && (key === 'ArrowDown' || key === 'ArrowUp'))

/** The properties of a mode: the properties of the Select, and the state that the two modes share. */
export interface SelectModeProps extends Omit<SelectProps, 'native' | 'value' | 'defaultValue' | 'onValueChange' | 'ref' | 'onFocus' | 'onBlur'> {
  state: SelectState
  emit: (moment: Moment) => void
}

export function SelectNative({
  state,
  emit,
  label,
  options,
  placeholder,
  help: helpText,
  error: errorText,
  disabledReason,
  optional,
  optionalLabel = '(optional)',
  size = 'md',
  disabled,
  required,
  name,
  form,
  autoComplete,
  id: ownId,
  className,
  'aria-describedby': describedByProp,
  // These two are for the list. The browser does not tell when the picker of the system opens.
  defaultOpen: _defaultOpen,
  onOpenChange: _onOpenChange,
  // The data attributes go to the control.
  ...data
}: SelectModeProps) {
  const help = disabled && disabledReason ? disabledReason : helpText
  // select/disabled: a disabled select shows its cause and no error.
  const error = disabled ? undefined : errorText
  const autoId = useId()
  const id = ownId ?? autoId
  const messageId = useId()
  const shown = state.value ?? ''
  const selected = options.find((option) => option.value === shown)
  // select/moment: the picker of the system tells no open state. The select keeps it from the press, the change, the
  // blur, and the cancel of the picker.
  const open = useRef(false)
  const show = () => {
    // On a phone, the picker is modal: a press on an "open" select tells that the last picker closed with no change.
    if (open.current) emit('close')
    open.current = true
    emit('open')
  }
  const hide = () => {
    if (!open.current) return
    open.current = false
    emit('close')
  }
  const hideRef = useRef(hide)
  hideRef.current = hide
  useEffect(() => {
    const el = state.control.current
    const onCancel = () => hideRef.current()
    el?.addEventListener('cancel', onCancel)
    return () => el?.removeEventListener('cancel', onCancel)
  }, [state.control])
  return (
    <div data-mono="select" data-size={size} data-native="" className={cx(selectField, className)}>
      <label htmlFor={id} data-part="label" className={selectLabel}>
        <SelectLabelText label={label} optional={optional} optionalLabel={optionalLabel} />
      </label>
      <div className="relative">
        <select
          {...data}
          ref={state.setControl}
          id={id}
          // select/disabled: a disabled select sends no value, as a disabled native select.
          name={disabled ? undefined : name}
          form={form}
          value={shown}
          autoComplete={autoComplete}
          // select/language: the name of the option that shows. The placeholder has the language of the page.
          lang={selected?.lang}
          // select/required: assistive technology tells the state. The browser does no check, thus it shows no message.
          aria-required={required || undefined}
          // select/disabled: the select stays in the focus order. Thus it has aria-disabled, not the disabled attribute,
          // and the handlers stop the press, the keys, and the change.
          aria-disabled={disabled || undefined}
          data-disabled={disabled ? '' : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(describedByProp, Boolean(error || help) && messageId)}
          data-part="trigger"
          data-placeholder={shown === '' ? '' : undefined}
          onMouseDown={(event) => {
            if (disabled) event.preventDefault()
          }}
          onPointerDown={(event) => {
            if (!disabled && event.button === 0) show()
          }}
          onKeyDown={(event) => {
            if (disabled) {
              if (event.key !== 'Tab') event.preventDefault()
              return
            }
            if (opens(event.key, event.altKey)) show()
          }}
          onChange={(event) => {
            // A disabled select keeps its value: the controlled value puts the old option back.
            if (disabled) return
            const next = event.currentTarget.value
            state.change(next === '' ? null : next)
            hide()
          }}
          onFocus={state.focus.enter}
          onBlur={(event) => {
            hide()
            state.focus.leave(event)
          }}
          className={cx(
            selectTrigger(size, Boolean(error), Boolean(disabled)),
            selectNativeEnd,
            languageDirection(selected?.lang) && selectNativeOwnStart,
            shown === '' ? 'text-mono-fg-muted' : 'text-mono-fg',
            '[&>option]:text-mono-fg',
          )}
        >
          {/* select/form: with no selection, the form sends an empty value, as in the list mode. */}
          {shown === '' ? (
            <option value="" hidden>
              {placeholder ?? ''}
            </option>
          ) : null}
          {options.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled} lang={option.lang ?? (selected?.lang && '')} dir={languageDirection(option.lang)}>
              {option.label}
            </option>
          ))}
        </select>
        <span aria-hidden="true" data-part="chevron" className={cx(selectChevron, selectNativeChevron)}>
          <IconChevron />
        </span>
      </div>
      <SelectMessage help={help} error={error} id={messageId} />
    </div>
  )
}
