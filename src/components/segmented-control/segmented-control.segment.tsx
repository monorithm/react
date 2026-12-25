// A segment of the Segmented control (contract: ir/contracts/segmented-control.json): one option, a radio button.
import { Radio as BaseRadio } from '@base-ui/react/radio'
import { type ReactNode, useId, useRef } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { FOCUS } from '@monorithm/react/lib/row'
import { useFocusExit } from '@monorithm/react/hooks/use-focus-exit'
import { useTip } from '../tooltip/tooltip.tip'
import { segment as segmentClass, segmentIcon, segmentLabel, segmentLabelLayer } from './segmented-control.variants'

/** One option of the control. */
export interface SegmentedControlSegment {
  value: string
  /** The name of the option, for example "30d". It is also the accessible name (segmented-control/role). */
  label: string
  /** An icon at the start side of the label. Assistive technology does not read it (segmented-control/icon). */
  icon?: ReactNode
  /** Show only the icon. The label stays the accessible name, for example "Grid" (segmented-control/icon). */
  iconOnly?: boolean
  disabled?: boolean
  /** The cause of the disabled state, for assistive technology (segmented-control/disabled). Also show it on the screen. */
  disabledReason?: string
}

/** Two to five segments (segmented-control/count). */
export type SegmentedControlSegments =
  | readonly [SegmentedControlSegment, SegmentedControlSegment]
  | readonly [SegmentedControlSegment, SegmentedControlSegment, SegmentedControlSegment]
  | readonly [SegmentedControlSegment, SegmentedControlSegment, SegmentedControlSegment, SegmentedControlSegment]
  | readonly [SegmentedControlSegment, SegmentedControlSegment, SegmentedControlSegment, SegmentedControlSegment, SegmentedControlSegment]

/** One segment. With no tabIndex, Base UI selects the segment that Tab goes to. */
export function Segment({ segment, tabIndex }: { segment: SegmentedControlSegment; tabIndex?: number }) {
  const { value, label, icon, iconOnly, disabled, disabledReason } = segment
  const ref = useRef<HTMLElement>(null)
  // segmented-control/focus-stays
  useFocusExit(ref, '[role="radiogroup"]', '[role="radio"]')
  const reasonId = useId()
  const reason = disabled && disabledReason ? reasonId : undefined
  // segmented-control/icon: a tip shows the label.
  const { trigger, node: tip } = useTip({ label: iconOnly ? (disabled && disabledReason) || label : undefined })
  return (
    <>
      <BaseRadio.Root
        {...trigger}
        ref={ref}
        value={value}
        disabled={disabled}
        {...(tabIndex === undefined ? null : { tabIndex })}
        aria-label={iconOnly ? label : undefined}
        aria-describedby={reason}
        data-part="segment"
        // segmented-control/focus: the focus ring of the language, for keyboard focus only.
        className={cx(segmentClass, FOCUS)}
      >
        {icon ? (
          <span aria-hidden="true" data-part="icon" className={segmentIcon}>
            {icon}
          </span>
        ) : null}
        {iconOnly ? null : (
          <span data-part="label" className={segmentLabel}>
            <span className={segmentLabelLayer}>{label}</span>
            <span aria-hidden="true" className={cx(segmentLabelLayer, 'invisible font-mono-strong')}>
              {label}
            </span>
          </span>
        )}
        {reason ? (
          <span id={reason} hidden>
            {disabledReason}
          </span>
        ) : null}
      </BaseRadio.Root>
      {tip}
    </>
  )
}
