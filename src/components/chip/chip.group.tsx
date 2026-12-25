// A set of chips (contract: ir/contracts/chip.json): the gap between the chips and the Clear filters action.
import { type HTMLAttributes, type ReactNode, type Ref, useImperativeHandle, useRef, useState } from 'react'
import { useFocusAfter } from '@monorithm/react/hooks/use-focus-after'
import { useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { cx } from '@monorithm/react/lib/cx'
import { Button } from '../button/button'
import { ChipGroupContext } from './chip.context'
import { chipSet } from './chip.variants'

/** The Clear filters action. With no clearLabel, the set shows no action. */
type ClearProps = { clearLabel?: undefined; onClear?: undefined } | { clearLabel: ReactNode; onClear?: () => void }

export type ChipGroupProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
  /** The name of the set for assistive technology, for example "Filters". */
  label: string
  /** The chips. */
  children: ReactNode
  ref?: Ref<HTMLDivElement>
} & ClearProps

/**
 * A set of chips, with a gap of 8 px (chip/gap). The chips go from the start side to the end side: from right to left in a
 * right-to-left layout (chip/direction). The Clear filters action is at the end (chip/clear).
 */
export function ChipGroup({ label, children, clearLabel, onClear, className, ref, ...native }: ChipGroupProps) {
  const root = useRef<HTMLDivElement>(null)
  useImperativeHandle(ref, () => root.current as HTMLDivElement, [])
  const [clears, setClears] = useState(0)
  // chip/set-focus: the set gets the focus when the chip or the action with the focus goes away. The set can go away too.
  useKeptFocus(root, () => root.current)
  useFocusAfter(root)
  return (
    <div {...native} ref={root} role="group" aria-label={label} tabIndex={-1} data-mono="chip" data-part="set" className={cx(chipSet, className)}>
      <ChipGroupContext.Provider value={clears}>{children}</ChipGroupContext.Provider>
      {clearLabel !== undefined ? (
        <Button
          variant="link"
          size="sm"
          // chip/clear: each filter chip goes off. The app sets each chip that it controls to off, and each menu chip to
          // no value, in onClear. chip/menu-moment: the change emits no moment of a chip.
          onClick={() => {
            setClears((n) => n + 1)
            onClear?.()
          }}
        >
          {clearLabel}
        </Button>
      ) : null}
    </div>
  )
}
