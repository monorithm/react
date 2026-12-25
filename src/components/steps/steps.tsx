// The Steps of the language (contract: ir/contracts/steps.json): the position in a flow. It is a list, not a control: the
// buttons of the flow move between the steps (steps/control).
import type { HTMLAttributes, ReactNode, Ref } from 'react'
import { IconCheck } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { body, check, container, label as labelClass, labels, line, lineColors, list, mark, marks, narrowLabels, narrowLines, narrowSteps, step as stepClass, type StepCount, type StepsState } from './steps.variants'

export interface StepsItem {
  /** The name of the step in one or two words, for example "Payment". */
  label: ReactNode
  /** The React key of the step. The default is the index. */
  id?: string
}

/** The other attributes, for example data-testid, go to the root. */
export interface StepsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The name of the list, for example "Checkout steps" (steps/role). */
  label: string
  /** Two to five steps (steps/count). */
  steps: readonly StepsItem[]
  /** The index of the current step. When the flow is completed, give the number of the steps (steps/one-current). */
  current: number
  /** The states for assistive technology (steps/state-text). The defaults are "Completed", "Current step", and "Not completed". */
  doneLabel?: string
  currentLabel?: string
  upcomingLabel?: string
  /** The locale of the numbers. The default is the locale of the runtime. */
  locale?: Intl.LocalesArgument
  className?: string
  ref?: Ref<HTMLDivElement>
}

export function Steps({ label, steps, current, doneLabel = 'Completed', currentLabel = 'Current step', upcomingLabel = 'Not completed', locale, className, ref, ...native }: StepsProps) {
  const stateLabels: Record<StepsState, string> = { done: doneLabel, current: currentLabel, upcoming: upcomingLabel }
  const numbers = new Intl.NumberFormat(locale)
  const count: StepCount = steps.length > 3 ? 'many' : 'few'
  return (
    <div {...native} ref={ref} data-mono="steps" className={cx(container, className)}>
      {/* role="list": Safari removes the list role from a list with no bullets. */}
      <ol role="list" aria-label={label} className={cx(list, narrowLines[count])}>
        {steps.map((step, index) => {
          const state: StepsState = index < current ? 'done' : index === current ? 'current' : 'upcoming'
          return (
            <li key={step.id ?? index} data-part="step" data-state={state} aria-current={state === 'current' ? 'step' : undefined} className={cx(stepClass, state !== 'current' && narrowSteps[count])}>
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
                {/* steps/direction: bdi keeps the direction of the script. Thus the ellipsis is at the end of the label. */}
                <bdi data-part="label" className={cx(labelClass, labels[state], state !== 'current' && narrowLabels[count])}>
                  {step.label}
                </bdi>
                <span className="sr-only">, {stateLabels[state]}</span>
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
