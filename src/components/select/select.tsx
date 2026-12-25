// The Select of the language (contract: ir/contracts/select.json). Base UI gives the behavior and the accessibility of
// the list: the combobox, the listbox, the keys, the typeahead, the position, and the value for the form. The tokens and
// the geometry of the contract give the look (select.variants.ts, components.css). On a phone, the Select uses the
// select of the system (select.native.tsx).
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Select as Base } from '@base-ui/react/select'
import { type FocusEvent, type ReactNode, type Ref, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { type OverlayLayer, overlayLayer } from '@monorithm/react/lib/overlay-layer'
import { useErrorMoment } from '@monorithm/react/hooks/use-error-moment'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconChevron } from '@monorithm/react/icons'
import { SelectLabelText, SelectMessage } from './select.field'
import { type SelectModeProps, SelectNative, useSystemPicker } from './select.native'
import { SelectItem, type SelectOption } from './select.option'
import { useSelectState } from './select.state'
import {
  selectChevron,
  selectField,
  selectLabel,
  selectList,
  selectPopup,
  selectBackdrop,
  selectPositioner,
  type SelectSize,
  selectTrigger,
  selectTriggerEnd,
  selectValue,
} from './select.variants'

export interface SelectProps {
  /** The name of the select, above the trigger. "Category" (select/name). The placeholder is not the label. */
  label: ReactNode
  /** The options: a short list (select/use). For a long list, use a combobox. */
  options: readonly SelectOption[]
  /** The value of the selected option, or null for no selection. */
  value?: string | null
  /** The first value. A reset of the form brings it back (select/reset). */
  defaultValue?: string | null
  /** Called at the change of the value. The moment select comes first (select/moment). A reset has no moment. */
  onValueChange?: (value: string | null) => void
  /** The text of the trigger when no option is selected, in the muted text color (select/trigger). */
  placeholder?: string
  /** One line of help text below the trigger (select/help). */
  help?: ReactNode
  /** The error. It replaces the help text, and tells how to correct the value (select/error). Show it only after the
   * user moves away from the select or sends the form (select/error-time). */
  error?: ReactNode
  /** The cause of the disabled state. It replaces the help text when the select is disabled (select/disabled). */
  disabledReason?: ReactNode
  /** An optional select: the label ends with the word optional (select/name). A necessary select has no mark. */
  optional?: boolean
  /** The word after the label of an optional select. The default is "(optional)". */
  optionalLabel?: ReactNode
  size?: SelectSize
  disabled?: boolean
  /** A necessary select. Assistive technology tells the state. The browser does no check (select/required). */
  required?: boolean
  /** The form sends the value of the selected option under this name (select/form). */
  name?: string
  form?: string
  /** The autofill value, for example "country" or "address-level1" (select/autofill). */
  autoComplete?: string
  /** Called when the focus comes into the field. The trigger and the list are one field (select/field-focus). */
  onFocus?: (event: FocusEvent<HTMLElement>) => void
  /** Called when the focus goes out of the field, not when it goes into the list (select/field-focus). */
  onBlur?: (event: FocusEvent<HTMLElement>) => void
  /** The id of the control. */
  id?: string
  /**
   * true: a native select that opens the picker of the system. false: the list of the language. With no value, the
   * Select uses the native select on a phone: a device with touch as the primary input and no hover
   * (select/system-picker).
   */
  native?: boolean
  /** The list is open at the first render. */
  defaultOpen?: boolean
  /** Called when the list opens or closes. The moments open and close come first (select/moment). */
  onOpenChange?: (open: boolean) => void
  /** The classes of the root. The id, the data attributes, and aria-describedby go to the control. */
  className?: string
  'aria-describedby'?: string
  /** The control that gets the focus: the button of the list, or the native select. */
  ref?: Ref<HTMLElement>
}

export function Select({ native, value, defaultValue, onValueChange, onFocus, onBlur, ref, ...props }: SelectProps) {
  const phone = useSystemPicker()
  const emit = useMoment('select')
  const state = useSelectState({ options: props.options, value, defaultValue, onValueChange, form: props.form, onFocus, onBlur, ref, emit })
  // select/moment: the error emits one moment, in the frame in which it shows. The two modes share it.
  useErrorMoment(emit, Boolean(props.error) && !props.disabled)
  const Mode = (native ?? phone) ? SelectNative : SelectListbox
  return <Mode {...props} state={state} emit={emit} />
}

/** The axes of the trigger, for the list in the portal: the list is not inside the elements of the trigger. */
interface Context {
  theme?: string
  density?: string
  motion?: string
  lang?: string
  dir: 'ltr' | 'rtl'
  /** The gap between the trigger and the list, from the geometry: --mono-select-list-gap (select/list). */
  gap: number
  /** The layer of the list: above the surface that holds the trigger (select/layer). */
  layer: OverlayLayer
  /** The id of the trigger. A dialog that a selection opens gives the focus back to the trigger. */
  trigger?: string
}

const NO_CONTEXT: Context = { dir: 'ltr', gap: 0, layer: overlayLayer(null) }

function contextOf(trigger: HTMLElement | null): Context {
  if (!trigger) return NO_CONTEXT
  const axis = (name: string) => trigger.closest(`[${name}]`)?.getAttribute(name) ?? undefined
  const gap = Number.parseFloat(getComputedStyle(trigger).getPropertyValue('--mono-select-list-gap'))
  return {
    theme: axis('data-theme'),
    density: axis('data-density'),
    motion: axis('data-motion'),
    lang: axis('lang'),
    dir: axis('dir') === 'rtl' ? 'rtl' : 'ltr',
    gap: Number.isFinite(gap) ? gap : 0,
    layer: overlayLayer(trigger),
    trigger: trigger.id,
  }
}

// A key that types a character: typeahead (select/typeahead). Space opens the list.
const types = (event: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean }) =>
  event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey

function SelectListbox({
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
  id,
  className,
  'aria-describedby': describedByProp,
  defaultOpen,
  onOpenChange,
  // The data attributes go to the control.
  ...data
}: SelectModeProps) {
  const { focus } = state
  const help = disabled && disabledReason ? disabledReason : helpText
  // select/disabled: a disabled select shows its cause and no error.
  const error = disabled ? undefined : errorText
  const messageId = useId()
  const [open, setOpenState] = useState(defaultOpen === true && !disabled)
  const isOpen = useRef(open)
  const pendingKey = useRef<string | null>(null)
  const [context, setContext] = useState<Context>(NO_CONTEXT)

  const setOpen = (next: boolean) => {
    // select/disabled: the list of a disabled select does not open. select/moment: thus it emits no moment.
    if (next && disabled) return
    if (isOpen.current === next) return
    isOpen.current = next
    // select/moment: open when the list opens, close when it closes.
    emit(next ? 'open' : 'close')
    setOpenState(next)
    onOpenChange?.(next)
  }

  // The list in the portal gets the axes of the trigger before the first frame.
  useLayoutEffect(() => {
    if (open) setContext(contextOf(state.control.current))
  }, [open, state.control])

  // select/field-focus: the list is a part of the field until it is out of view, or until the native select replaces it.
  // The two functions use only refs, thus they do not become old.
  useLayoutEffect(() => {
    if (open) focus.opened()
  }, [open])
  useLayoutEffect(() => focus.closed, [])

  // select/typeahead: a key opens a closed list. Then the open list gets the key: its typeahead moves the active option.
  useEffect(() => {
    const key = pendingKey.current
    if (!open || key === null) return
    pendingKey.current = null
    const timer = setTimeout(() => {
      focus.popup.current?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    })
    return () => clearTimeout(timer)
  }, [open])

  return (
    <div data-mono="select" data-size={size} className={cx(selectField, className)}>
      <Base.Root<string>
        id={id}
        items={options}
        value={state.value}
        // select/disabled: Base UI takes a disabled trigger out of the focus order. Thus the select is read-only for
        // Base UI, and the open state stays closed.
        readOnly={disabled}
        name={disabled ? undefined : name}
        form={form}
        // select/autofill: Base UI puts it on the input that the form sends.
        autoComplete={autoComplete}
        open={open}
        onOpenChange={(next) => setOpen(next)}
        onOpenChangeComplete={(next) => {
          if (!next) focus.closed()
        }}
        onValueChange={state.change}
      >
        <Base.Label data-part="label" className={selectLabel}>
          <SelectLabelText label={label} optional={optional} optionalLabel={optionalLabel} />
        </Base.Label>
        <Base.Trigger
          {...data}
          ref={state.setControl}
          data-part="trigger"
          data-disabled={disabled ? '' : undefined}
          aria-disabled={disabled || undefined}
          aria-readonly={undefined}
          // select/required: assistive technology tells the state. The property of Base UI also starts the check of the
          // browser, thus the select does not use it.
          aria-required={required || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(describedByProp, Boolean(error || help) && messageId)}
          onKeyDown={(event) => {
            if (disabled || open) return
            // select/keyboard: with no selection, the up arrow also makes the first option active. Base UI makes the
            // last option active, thus the Home key of the open list replaces it.
            const key = types(event) ? event.key : event.key === 'ArrowUp' && state.value === null ? 'Home' : null
            if (key === null) return
            // select/typeahead: a closed list opens. Base UI selects the option at once, thus its handler does not run.
            event.preventBaseUIHandler()
            event.preventDefault()
            pendingKey.current = key
            setOpen(true)
          }}
          onFocus={focus.enter}
          onBlur={focus.leave}
          className={cx(selectTrigger(size, Boolean(error), Boolean(disabled)), selectTriggerEnd)}
        >
          <Base.Value data-part="value" placeholder={placeholder} className={selectValue} />
          <Base.Icon data-part="chevron" className={selectChevron}>
            <IconChevron />
          </Base.Icon>
        </Base.Trigger>
        <SelectMessage help={help} error={error} id={messageId} />
        {/* select/direction: the list opens from the start corner of the trigger. In right-to-left, the right corner. */}
        <DirectionProvider direction={context.dir}>
          <Base.Portal>
            {context.layer === NO_CONTEXT.layer ? null : <Base.Backdrop data-part="backdrop" className={cx(selectBackdrop, context.layer)} />}
            <Base.Positioner
              data-mono="select"
              data-theme={context.theme}
              data-density={context.density}
              data-motion={context.motion}
              lang={context.lang}
              dir={context.dir}
              // select/list: 4 px below the trigger, or 4 px above it if it does not fit below.
              side="bottom"
              align="start"
              sideOffset={context.gap}
              alignItemWithTrigger={false}
              className={cx(selectPositioner, context.layer)}
            >
              <Base.Popup ref={focus.popup} data-part="list" data-trigger={context.trigger} onBlur={focus.leave} className={selectPopup}>
                <Base.List className={selectList}>
                  {options.map((option) => (
                    <SelectItem key={option.value} option={option} />
                  ))}
                </Base.List>
              </Base.Popup>
            </Base.Positioner>
          </Base.Portal>
        </DirectionProvider>
      </Base.Root>
    </div>
  )
}
