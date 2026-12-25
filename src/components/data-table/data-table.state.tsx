// The message that replaces the rows of the Data table: no rows, no result, or an error (data-table/states).
import { Button } from '../button/button'
import type { DataTableMessage } from './data-table.types'
import { state, stateIcon, stateText, stateTitle } from './data-table.variants'

export function TableMessage({ message, kind }: { message: DataTableMessage; kind: 'empty' | 'no-result' | 'error' }) {
  const { title, text, icon, action } = message
  return (
    <div data-part="state" data-kind={kind} className={state}>
      {icon ? (
        <span aria-hidden="true" className={stateIcon}>
          {icon}
        </span>
      ) : null}
      <p className={stateTitle[kind === 'error' ? 'error' : 'default']}>{title}</p>
      {text ? <p className={stateText}>{text}</p> : null}
      {action ? <Button onClick={action.onClick}>{action.label}</Button> : null}
    </div>
  )
}
