// The Timeline of the language (contract: ir/contracts/timeline.json): the steps of a status with their dates. It is a
// list, not a control. The tokens and the geometry of the contract give the look (timeline.variants.ts, components.css).
import type { ReactNode, Ref } from 'react'
import { IconCheck } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import {
  check,
  connector,
  connectorColors,
  date as dateClass,
  dot,
  label as labelClass,
  labels,
  list,
  mark,
  marks,
  step as stepClass,
  texts,
  type TimelineState,
} from './timeline.variants'

export interface TimelineStep {
  /** The name of the step, for example "Shipped". */
  label: ReactNode
  /** The date of the step in the format of the locale, or the expected date, for example "Expected 28 Oct" (timeline/date). */
  date: ReactNode
  /** The same date for machines, in ISO 8601, for example "2026-10-27T08:30". */
  dateTime?: string
  /** A short text after the date, for example "with the courier". */
  note?: ReactNode
  /** The React key of the step. The default is the index. */
  id?: string
}

/** The texts of the states for assistive technology (timeline/state-text). */
export interface TimelineStateLabels {
  done: string
  current: string
  upcoming: string
}

export interface TimelineProps {
  /** The name of the list, for example "Status of the order" (timeline/role). */
  label: string
  /** The steps, from the first to the last. */
  steps: readonly TimelineStep[]
  /**
   * The index of the current step. The steps before it are completed (timeline/one-current). When all the steps are
   * completed, give the number of the steps. Change it only when the system confirms the step (timeline/confirmed).
   */
  current: number
  /** The texts of the states. The default is English. */
  stateLabels?: TimelineStateLabels
  id?: string
  className?: string
  ref?: Ref<HTMLOListElement>
}

const english: TimelineStateLabels = { done: 'Completed', current: 'Current step', upcoming: 'Not completed' }

/** timeline/one-current: the index of the current step gives the state of each step. */
const stateOf = (index: number, current: number): TimelineState => (index < current ? 'done' : index === current ? 'current' : 'upcoming')

export function Timeline({ label, steps, current, stateLabels = english, id, className, ref }: TimelineProps) {
  return (
    // role="list": Safari removes the list role from a list with no bullets.
    <ol ref={ref} id={id} role="list" aria-label={label} data-mono="timeline" className={cx(list, className)}>
      {steps.map((step, index) => {
        const state = stateOf(index, current)
        return (
          <li key={step.id ?? index} data-part="step" data-state={state} aria-current={state === 'current' ? 'step' : undefined} className={stepClass}>
            {index < steps.length - 1 ? (
              <span aria-hidden="true" data-part="line" className={cx(connector, connectorColors[state === 'done' ? 'done' : 'rest'])} />
            ) : null}
            <span aria-hidden="true" data-part="mark" className={cx(mark, marks[state])}>
              {state === 'done' ? <IconCheck strokeWidth={3} className={check} /> : null}
              {state === 'current' ? <span className={dot} /> : null}
            </span>
            <span className={texts}>
              <span data-part="label" className={cx(labelClass, labels[state])}>
                <bdi>{step.label}</bdi>
                <span className="sr-only">, {stateLabels[state]}</span>
              </span>
              {/* timeline/direction: bdi keeps the sequence of a date in a text of the other direction. */}
              <span data-part="date" className={dateClass}>
                <bdi>
                  {step.dateTime ? <time dateTime={step.dateTime}>{step.date}</time> : step.date}
                  {step.note === undefined || step.note === null ? null : (
                    <span data-part="note">
                      {' \u00b7 '}
                      {step.note}
                    </span>
                  )}
                </bdi>
              </span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}
