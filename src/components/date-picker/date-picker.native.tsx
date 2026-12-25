// The date picker of the system (contract: ir/contracts/date-picker.json, date-picker/system-picker). On a phone and on a
// tablet, a native date input opens the picker of the system. The field keeps its look, its label, and its messages.
import { Field } from '@base-ui/react/field'
import { useId, useRef, useState } from 'react'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconCalendar, IconChevron } from '@monorithm/react/icons'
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
  const { min, max, disabled, required, name, form, id } = props
  const labelId = useId()
  const emit = useMoment('date-picker')
  const state: DatePickerState = useDatePicker(props)
  // The date of the picker of the system, when it is not permitted. The field shows it with the error.
  const [refused, setRefused] = useState<string | null>(null)
  const error = props.error ?? (refused ? state.problem(refused) : undefined)
  const shown = refused ?? state.selected ?? ''

  // date-picker/moment: the picker of the system does not tell that it is open. A press opens it, and the blur closes it.
  const open = useRef(false)
  const close = () => {
    if (open.current) emit('close')
    open.current = false
  }
  return (
    <ComboboxFrame {...props} mono="date-picker" vars={datePickerVars} labelId={labelId} error={error}>
      <div data-part="box" data-disabled={disabled ? '' : undefined} data-invalid={error ? '' : undefined} className={datePickerBox}>
        <span aria-hidden="true" data-part="icon" className={datePickerIcon}>
          <IconCalendar />
        </span>
        <Field.Control
          type="date"
          id={id}
          data-part="input"
          data-empty={shown === '' ? '' : undefined}
          name={name}
          form={form}
          min={min}
          max={max}
          required={required}
          value={shown}
          onClick={() => {
            close()
            open.current = true
            emit('open')
          }}
          onChange={(event) => {
            const next = event.currentTarget.value
            const problem = next !== '' && state.problem(next)
            setRefused(problem ? next : null)
            if (state.commit(next === '' || problem ? null : next)) emit('select')
          }}
          onBlur={close}
          className={`peer ${datePickerSystemInput}`}
        />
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
