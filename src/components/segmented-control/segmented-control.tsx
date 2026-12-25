// The Segmented control of the language (contract: ir/contracts/segmented-control.json). Base UI (Radio group) gives
// the behavior and the accessibility: a radio group with its name, a radio button for each segment, the arrow keys,
// and the value for the form. The tokens and the geometry of the contract give the look (segmented-control.variants.ts).
import { DirectionProvider, type TextDirection, useDirection } from '@base-ui/react/direction-provider'
import { RadioGroup as BaseGroup } from '@base-ui/react/radio-group'
import { type CSSProperties, type FocusEvent, type Ref, useLayoutEffect, useRef, useState } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { useFieldValue } from '@monorithm/react/hooks/use-field-value'
import { focusOption, useFocusRef } from '@monorithm/react/hooks/use-focus-ref'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { Segment, type SegmentedControlSegments } from './segmented-control.segment'
import { pill, type Size, track, trackHeights, trackWidth } from './segmented-control.variants'

export interface SegmentedControlProps {
  /** The name of the group, for example "Period" or "View" (segmented-control/name). */
  label: string
  /** The options: two to five segments (segmented-control/count). */
  segments: SegmentedControlSegments
  value?: string
  /**
   * The selected segment at the start and after a reset of the form (segmented-control/reset). The default is the first
   * segment that is not disabled.
   */
  defaultValue?: string
  /** Called at the change of the selection, with the value of the selected segment. A reset of the form also calls it. */
  onValueChange?: (value: string) => void
  /** md: the default. lg: the large size, for a TV (segmented-control/tv). */
  size?: Size
  /**
   * The full width of the container. With no value, the control has it in a window less than 768 px wide, and it is as wide as
   * its labels in a wider window (segmented-control/full-width). Use false for a control next to other parts of a row.
   */
  block?: boolean
  /** The form sends the value of the selected segment under this name (segmented-control/form). */
  name?: string
  /** The id of the form, for a control that is outside its form. */
  form?: string
  disabled?: boolean
  /** Called when the focus goes into the control. A move between two segments does not call it. */
  onFocus?: (event: FocusEvent<HTMLElement>) => void
  /** Called when the focus goes out of the control. */
  onBlur?: (event: FocusEvent<HTMLElement>) => void
  /** The id of the group. The group also gets aria-describedby and each data attribute. */
  id?: string
  className?: string
  'aria-describedby'?: string
  /** The segment that takes the focus: the selected segment, or the first available segment. */
  ref?: Ref<HTMLElement>
}

/** The direction of the layout of an element: the CSS direction, or the dir attribute of an ancestor. */
const directionOf = (element: HTMLElement): TextDirection =>
  getComputedStyle(element).direction === 'rtl' || element.closest('[dir]')?.getAttribute('dir')?.toLowerCase() === 'rtl' ? 'rtl' : 'ltr'

export function SegmentedControl({
  label,
  segments,
  value,
  defaultValue,
  onValueChange,
  size = 'md',
  block,
  name,
  form,
  disabled,
  onFocus,
  onBlur,
  className,
  ref,
  ...rest
}: SegmentedControlProps) {
  const emit = useMoment('segmented-control')
  const group = useRef<HTMLDivElement>(null)
  const [current, setCurrent] = useFieldValue(group, {
    value,
    defaultValue,
    // segmented-control/count: one segment is selected. With no value, the first segment that is not disabled.
    empty: (segments.find((s) => !s.disabled) ?? segments[0]).value,
    onChange: onValueChange,
    form,
  })
  const index = segments.findIndex((s) => s.value === current)
  // segmented-control/keyboard: Base UI moves the Tab stop with the focus only. After a reset, or a new value from the app,
  // the Tab stop must go to the selected segment. With no available selection, Base UI selects the segment.
  const tabStop = index >= 0 && !segments[index]?.disabled
  useFocusRef(ref, () => focusOption(group.current))
  // segmented-control/motion-keyboard: the last input. A key selects spring-quick for the pill, a pointer spring-control.
  const [input, setInput] = useState<'pointer' | 'keyboard'>('pointer')
  // segmented-control/direction-keys: Base UI reads the direction from its context. The control gives it the direction of
  // the layout. Thus the left arrow key selects the segment at the left, also in right-to-left.
  const contextDirection = useDirection()
  const [layoutDirection, setLayoutDirection] = useState<TextDirection | null>(null)
  const readDirection = () => {
    if (group.current) setLayoutDirection(directionOf(group.current))
  }
  useLayoutEffect(readDirection, [])
  return (
    <DirectionProvider direction={layoutDirection ?? contextDirection}>
      <BaseGroup
        {...rest}
        ref={group}
        data-mono="segmented-control"
        data-size={size}
        data-input={input}
        aria-label={label}
        name={name}
        form={form}
        value={current}
        disabled={disabled}
        onFocus={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) onFocus?.(event)
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) onBlur?.(event)
        }}
        onKeyDownCapture={() => setInput('keyboard')}
        onPointerDownCapture={() => setInput('pointer')}
        onFocusCapture={readDirection}
        // segmented-control/moment: the moment comes at the change of the selection, not at the end of the pill motion.
        // A press on the selected segment and a disabled segment make no change, thus no moment.
        onValueChange={(next: unknown) => {
          if (next === current) return
          emit('select')
          setCurrent(next as string)
        }}
        style={{ '--seg-count': segments.length, '--seg-index': index } as CSSProperties}
        className={cx(track, trackHeights[size], trackWidth(block), className)}
      >
        {index >= 0 ? <span aria-hidden="true" data-part="pill" className={pill} /> : null}
        {segments.map((segment, i) => (
          <Segment key={segment.value} segment={segment} tabIndex={tabStop ? (i === index ? 0 : -1) : undefined} />
        ))}
      </BaseGroup>
    </DirectionProvider>
  )
}
