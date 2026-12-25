// The date picker of the system (contract: ir/contracts/date-picker.json, date-picker/system-picker). On a phone and on a
// tablet, a native date input opens the picker of the system. The field keeps its look, its label, and its messages.
import { Field } from '@base-ui/react/field'
import { useId, useRef, useState } from 'react'
import { useControlRef } from '@monorithm/react/hooks/use-control-ref'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconCalendar, IconChevron } from '@monorithm/react/icons'
import { dataOf, useFieldFocus } from '../combobox/combobox.control'
import { useTextError } from '../combobox/combobox.error'
import { ComboboxFrame } from '../combobox/combobox.field'
import type { DatePickerProps } from './date-picker'
import { type DatePickerState, useDatePicker } from './date-picker.state'
import {
  datePickerBox,
  datePickerIcon,
  datePickerSystemChevron,
  datePickerSystemInput,
  datePickerSystemPlaceholder,
  datePickerVars,
} from './date-picker.variants'

export function DatePickerNative(props: DatePickerProps) {
  const { min, max, disabled, name, form } = props
  const labelId = useId()
  const emit = useMoment('date-picker')
  const input = useRef<HTMLElement>(null)
  const setInput = useControlRef(input, props.ref)
  const focus = useFieldFocus({ ...props, control: input })
  // The date of the picker of the system, when it is not permitted. The field shows it with the error.
  const [refused, setRefused] = useState<string | null>(null)
  const state: DatePickerState = useDatePicker(props, focus.root, () => setRefused(null))
  useTextError({ root: focus.root, input, wrong: refused !== null && !disabled, form })
  const error = disabled ? undefined : refused ? state.problem(refused) : props.error
  const shown = refused ?? state.selected ?? ''

  // date-picker/moment: the picker of the system does not tell that it is open. A press opens it, and the blur closes it.
  const open = useRef(false)
  const close = () => {
    if (open.current) emit('close')
    open.current = false
  }
  return (
    <ComboboxFrame {...props} mono="date-picker" vars={datePickerVars} labelId={labelId} focus={focus} error={error}>
      <div data-part="box" data-disabled={disabled ? '' : undefined} data-invalid={error ? '' : undefined} className={datePickerBox}>
        <span aria-hidden="true" data-part="icon" className={datePickerIcon}>
          <IconCalendar />
        </span>
        <Field.Control
          {...dataOf(props)}
          ref={setInput}
          type="date"
          id={props.id}
          data-part="input"
          readOnly={focus.held}
          aria-disabled={focus.held || undefined}
          aria-describedby={props['aria-describedby']}
          aria-required={props.required || undefined}
          autoComplete={props.autoComplete ?? 'off'}
          data-empty={shown === '' ? '' : undefined}
          name={focus.held ? undefined : name}
          // date-picker/not-permitted: the input of a refused date is in no form. Thus the form does not get the date, and the
          // browser does not examine it. The field shows its own error and stops the form.
          form={refused ? '' : form}
          min={min}
          max={max}
          value={shown}
          onClick={() => {
            close()
            if (disabled) return
            open.current = true
            emit('open')
          }}
          onChange={(event) => {
            // Some platforms open their picker for a read-only date input.
            if (disabled) return
            const next = event.currentTarget.value
            const problem = next !== '' && state.problem(next)
            setRefused(problem ? next : null)
            if (state.commit(next === '' || problem ? null : next)) emit('select')
          }}
          onBlur={close}
          className={`peer ${datePickerSystemInput}`}
        />
        {refused && name ? <input type="hidden" name={name} form={form} value="" disabled={disabled} /> : null}
        {shown === '' ? (
          <span aria-hidden="true" data-part="placeholder" className={datePickerSystemPlaceholder}>
            {state.placeholder}
          </span>
        ) : null}
        <span aria-hidden="true" data-part="chevron" className={datePickerSystemChevron}>
          <IconChevron />
        </span>
      </div>
    </ComboboxFrame>
  )
}
