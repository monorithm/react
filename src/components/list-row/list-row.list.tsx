// The list of the List rows (contract: ir/contracts/list-row.json): each row is an item of a list with a name.
import { Children, cloneElement, Fragment, type HTMLAttributes, isValidElement, type ReactElement, type ReactNode, type Ref } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { item, list } from './list-row.variants'

/** The other attributes go to the list. */
export interface ListProps extends Omit<HTMLAttributes<HTMLUListElement>, 'children'> {
  /** The name of the list, for example "Orders". With a title on the screen, give `aria-labelledby` and no label. */
  label?: string
  /** The rows: ListRow elements, each with a key. */
  children: ReactNode
  className?: string
  ref?: Ref<HTMLUListElement>
}

/** The rows, also the rows of a fragment. Each one keeps a key of its own. */
const rowsOf = (children: ReactNode): ReactElement[] =>
  Children.toArray(children).flatMap((child) => {
    if (!isValidElement<{ children?: ReactNode }>(child)) return []
    if (child.type !== Fragment) return [child]
    return rowsOf(child.props.children).map((row) => cloneElement(row, { key: `${child.key}${row.key}` }))
  })

export function List({ label, children, className, ref, ...native }: ListProps) {
  return (
    // role="list": Safari removes the list role from a list with no bullets.
    <ul {...native} ref={ref} role="list" aria-label={label} data-mono="list-row" data-part="list" className={cx(list, className)}>
      {rowsOf(children).map((row) => (
        <li key={row.key} className={item}>
          {row}
        </li>
      ))}
    </ul>
  )
}
