// The table of the Chart (contract: ir/contracts/chart.json, chart/table): the same data in the same order, as exact
// values. It also shows each series that is in Other (chart/series-limit).
import { useRef } from 'react'
import { usePlainCopy } from '@monorithm/react/hooks/use-plain-copy'
import { useOverflow } from './chart.layout'
import type { ChartModel } from './chart.model'
import type { PointAt } from './chart.points'
import type { ChartTexts } from './chart.text'
import * as look from './chart.variants'

export interface ChartTableProps {
  model: ChartModel
  text: ChartTexts
  titleId: string
  /** The summary describes the table. The plot next to the table already has it (chart/both). */
  summaryId?: string
  categoryLabel: string
  axisTitle?: string
  selected: PointAt | null
}

export function ChartTable({ model, text, titleId, summaryId, categoryLabel, axisTitle, selected }: ChartTableProps) {
  const scroller = useRef<HTMLDivElement>(null)
  // A table that is wider than its frame scrolls. The keyboard then needs a Tab stop. When the table has sufficient space
  // again, the region can keep the focus that it has (chart/focus-stays).
  const overflow = useOverflow(scroller)
  // chart/minus: a program that gets a copy of the table reads each negative number.
  usePlainCopy(scroller)
  const columns = [
    ...model.series.map((s) => ({ values: s.values, head: s.label })),
    ...model.rest.map((s) => ({ values: s.values, head: text.part(s.label, text.other) })),
    // chart/stacked-total: the total is the last column.
    ...(model.totals ? [{ values: model.totals, head: text.total }] : []),
  ]
  const region = overflow ? ({ role: 'region', tabIndex: 0, 'aria-labelledby': titleId } as const) : { tabIndex: -1 }
  return (
    <div ref={scroller} {...region} className={look.scroller}>
      <table data-part="table" aria-labelledby={titleId} aria-describedby={summaryId} className={look.table}>
        {axisTitle ? <caption className={look.tableCaption}>{axisTitle}</caption> : null}
        <thead>
          <tr className={look.tableHeadRow}>
            <th scope="col" className={look.tableHead.start}>
              {categoryLabel}
            </th>
            {columns.map((c, i) => (
              <th key={i} scope="col" className={look.tableHead.end}>
                {c.head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {model.categories.map((category, index) => (
            <tr key={index} data-selected={selected?.index === index ? '' : undefined} className={look.tableRow}>
              <th scope="row" className={look.tableRowHead[category.time ? 'time' : 'name']}>
                {category.name}
                {index >= model.projectedFrom ? (
                  <>
                    {' '}
                    <span className={look.tableProjected}>{text.projected}</span>
                  </>
                ) : null}
              </th>
              {columns.map((c, i) => {
                const value = c.values[index]
                return (
                  <td key={i} className={look.tableCell}>
                    {value == null ? (
                      <>
                        <span aria-hidden="true">{'\u2013'}</span>
                        <span className="sr-only">{text.noValue}</span>
                      </>
                    ) : (
                      <bdi>{model.cell(value)}</bdi>
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
        {model.goal ? (
          <tfoot>
            <tr data-part="goal-row" className={look.tableRow}>
              <th scope="row" className={look.tableRowHead.name}>
                {model.goal.label}
              </th>
              <td colSpan={Math.max(columns.length, 1)} className={look.tableCell}>
                <bdi>{model.goal.value}</bdi>
              </td>
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  )
}
