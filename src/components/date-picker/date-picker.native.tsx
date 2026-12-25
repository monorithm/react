// The date picker of the system (contract: ir/contracts/date-picker.json, date-picker/system-picker). On a phone and on a
// tablet, the input of the field is a native date input, and it opens the picker of the system. The field keeps its look,
// its label, and its messages.
import type { Field } from '@base-ui/react/field'
import { type ComponentProps, type RefObject, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconChevron } from '@monorithm/react/icons'
import type { FieldFocus } from '../combobox/combobox.control'
import type { TextError } from '../combobox/combobox.error'
import { LocaleText } from '../combobox/combobox.text'
import type { DatePickerProps } from './date-picker'
import { isWhole, LAST_DATE } from './date-picker.iso'
import type { DatePickerState } from './date-picker.state'
import { datePickerSystemChevron, datePickerSystemInput, datePickerSystemPlaceholder } from './date-picker.variants'

type InputProps = ComponentProps<typeof Field.Control> & { 'data-empty'?: '' }

/** The properties of the native date input. */
export function useSystemInput(
  props: DatePickerProps,
  state: DatePickerState,
  control: RefObject<HTMLElement | null>,
  focus: FieldFocus,
  textError: TextError,
): InputProps {
  const { min, max, disabled, name, form } = props
  const { selected, typed, wrong } = state
  const emit = useMoment('date-picker')
  const id = useId()
  // date-picker/moment: the picker of the system does not tell that it is open. A press opens it, and the blur closes it.
  const open = useRef(false)
  // A key that changes the date is down. A typed date emits no moment.
  const typing = useRef(false)
  const close = () => {
    if (open.current) emit('close')
    open.current = false
  }
  // With a keyboard, the user can type a part of a date. Its value is empty, and only the browser knows that there is a part.
  const part = typed !== null && typed.iso === null
  const last = useRef(part)
  useEffect(() => {
    // date-picker/reset: after a reset of the form, React has the same empty value, and it does not write it to the input.
    const input = control.current as HTMLInputElement | null
    if (last.current && !part && input?.validity.badInput) {
      // Safari removes a part of a date only when the value changes: the input first gets a full date. Safari then keeps its old
      // result of the examination until the message of the app is written again.
      input.value = '2000-01-01'
      input.value = ''
      input.setCustomValidity(input.validity.customError ? input.validationMessage : '')
    }
    last.current = part
  }, [part])
  // The browser examines the inputs of the form when it sends. The Form of the language and an app can stop this.
  const [examines, setExamines] = useState(true)
  useLayoutEffect(() => {
    const owner = form === undefined ? control.current?.closest('form') : document.getElementById(form)
    setExamines(!owner?.hasAttribute('novalidate'))
  }, [wrong, form])
  const shown = (typed ? typed.iso : selected) ?? ''
  // date-picker/limits: the app can give a date that its limits do not permit, and the form sends it. With such a limit, the
  // browser stops the form with a message of its own.
  const given = typed ? '' : shown
  return {
    type: 'date',
    'data-empty': shown === '' && !typed ? '' : undefined,
    name: focus.held || wrong ? undefined : name,
    // date-picker/not-permitted: the input of a wrong date is in no form, thus the browser does not examine it. The field shows
    // its own error and stops the form. No form has this id: after an empty value, Firefox does not put the input into the form
    // again. The Form of the language finds its fields by their form, for its summary: there, the input stays in the form.
    form: wrong && examines ? `${id}-no-form` : form,
    min: min && given && given < min ? undefined : min,
    // With a last date, a browser stops the typing of the year after four digits.
    max: max && !(given && given > max) ? max : LAST_DATE,
    value: shown,
    onClick: () => {
      close()
      if (disabled) return
      open.current = true
      emit('open')
    },
    onChange: (event) => {
      // Some platforms open their picker for a read-only date input.
      if (disabled) return
      const iso = event.currentTarget.value || null
      if (iso && state.problem(iso)) state.write(isWhole(iso) ? state.formats.date(iso) : iso, iso)
      else if (state.select(iso) && !typing.current) emit('select')
    },
    onKeyDown: (event) => {
      typing.current = !event.altKey && /^(\p{Nd}|Arrow(Up|Down)|Backspace|Delete)$/u.test(event.key)
      // date-picker/not-permitted: Enter sends no form from an input that is in no form, thus the field shows its error here.
      if (event.key === 'Enter' && wrong) textError.examine()
    },
    onKeyUp: (event) => {
      // date-picker/not-permitted: the error goes away while the user corrects the date.
      if (typing.current) textError.clear()
      typing.current = false
      const { badInput } = (event.currentTarget as HTMLInputElement).validity
      if (badInput === part) return
      if (badInput) state.write(null, null)
      else state.settle()
    },
    onBlur: () => {
      close()
      if (wrong) textError.examine()
    },
    className: `peer ${datePickerSystemInput}`,
  }
}

/** The placeholder of an empty native input, and the chevron. The indicator of the browser covers the box. */
export function SystemMarks({ placeholder }: { placeholder?: string }) {
  return (
    <>
      {placeholder ? (
        <LocaleText aria-hidden="true" data-part="placeholder" className={datePickerSystemPlaceholder}>
          {placeholder}
        </LocaleText>
      ) : null}
      <span aria-hidden="true" data-part="chevron" className={datePickerSystemChevron}>
        <IconChevron />
      </span>
    </>
  )
}
