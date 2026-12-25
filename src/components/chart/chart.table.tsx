// The table of the Chart (contract: ir/contracts/chart.json, chart/table): the same data in the same order, as exact
// values. It also shows each series that is in Other (chart/series-limit).
import { useRef } from 'react'
import { useOverflow } from './chart.layout'
import type { ChartModel } from './chart.model'
import type { PointAt } from './chart.points'
import type { ChartMessages } from './chart.text'
import * as look from './chart.variants'

export interface ChartTableProps {
  model: ChartModel
  text: ChartMessages
  titleId: string
  summaryId: string
  categoryLabel: string
  axisTitle?: string
  selected: PointAt | null
}

export function ChartTable({ model, text, titleId, summaryId, categoryLabel, axisTitle, selected }: ChartTableProps) {
  const scroller = useRef<HTMLDivElement>(null)
  // A table that is wider than its frame scrolls. The keyboard then needs a Tab stop.
  const overflow = useOverflow(scroller)
  const columns = [...model.series.map((s) => ({ ...s, head: s.label })), ...model.rest.map((s) => ({ ...s, head: text.part(s.label, text.other) }))]
  const region = overflow ? ({ role: 'region', tabIndex: 0, 'aria-labelledby': titleId } as const) : undefined
  return (
    <div ref={scroller} {...region} className={look.scroller}>
      <table data-part="table" aria-labelledby={titleId} aria-describedby={summaryId} className={look.table}>
        {axisTitle ? <caption className={look.tableCaption}>{axisTitle}</caption> : null}
        <thead>
          <tr className={look.tableHeadRow}>
            <th scope="col" className={look.tableHead.start}>
              {categoryLabel}
            </th>
            {columns.map((c) => (
              <th key={c.head} scope="col" className={look.tableHead.end}>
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
              {columns.map((c) => {
                const value = c.values[index]
                return (
                  <td key={c.head} className={look.tableCell}>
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
      </table>
    </div>
  )
}
