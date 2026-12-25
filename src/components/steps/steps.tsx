// The Steps of the language (contract: ir/contracts/steps.json): the position in a flow. It is a list, not a control: the
// buttons of the flow move between the steps (steps/control).
import type { ReactNode, Ref } from 'react'
import { IconCheck } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { body, check, container, label as labelClass, labels, line, lineColors, list, mark, marks, step as stepClass, type StepState } from './steps.variants'

export interface StepsItem {
  /** The name of the step in one or two words, for example "Payment". */
  label: ReactNode
  /** The React key of the step. The default is the index. */
  id?: string
}

/** The texts of the states for assistive technology (steps/state-text). */
export interface StepsStateLabels {
  done: string
  current: string
  upcoming: string
}

export interface StepsProps {
  /** The name of the list, for example "Checkout steps" (steps/role). */
  label: string
  /** Two to five steps (steps/count). */
  steps: readonly StepsItem[]
  /** The index of the current step. When the flow is completed, give the number of the steps (steps/one-current). */
  current: number
  /** The texts of the states. The default is English. */
  stateLabels?: StepsStateLabels
  /** The locale of the numbers. The default is the locale of the runtime. */
  locale?: string
  id?: string
  className?: string
  ref?: Ref<HTMLDivElement>
}

const english: StepsStateLabels = { done: 'Completed', current: 'Current step', upcoming: 'Not completed' }

export function Steps({ label, steps, current, stateLabels = english, locale, id, className, ref }: StepsProps) {
  const numbers = new Intl.NumberFormat(locale)
  return (
    <div ref={ref} id={id} data-mono="steps" className={cx(container, className)}>
      {/* role="list": Safari removes the list role from a list with no bullets. */}
      <ol role="list" aria-label={label} className={list}>
        {steps.map((step, index) => {
          const state: StepState = index < current ? 'done' : index === current ? 'current' : 'upcoming'
          return (
            <li key={step.id ?? index} data-part="step" data-state={state} aria-current={state === 'current' ? 'step' : undefined} className={stepClass}>
              {/* steps/line: the line before a step has the accent color when the step before it is completed. */}
              {index > 0 ? <span aria-hidden="true" data-part="line" className={cx(line, lineColors[index <= current ? 'done' : 'rest'])} /> : null}
              <span className={body}>
                <span data-part="mark" className={cx(mark, marks[state])}>
                  {state === 'done' ? (
                    <>
                      <IconCheck strokeWidth={3} className={check} />
                      <span className="sr-only">{numbers.format(index + 1)}</span>
                    </>
                  ) : (
                    numbers.format(index + 1)
                  )}
                </span>{' '}
                <span data-part="label" className={cx(labelClass, labels[state])}>
                  {step.label}
                </span>
                <span className="sr-only">, {stateLabels[state]}</span>
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
