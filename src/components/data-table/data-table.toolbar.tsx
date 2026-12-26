// The toolbar and the bulk bar of the Data table (data-table/filter, data-table/search, data-table/bulk).
import { type ReactNode, useLayoutEffect, useRef } from 'react'
import { IconClose, IconMore, IconSearch } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { Button } from '../button/button'
import { Chip } from '../chip/chip'
import { ChipGroup } from '../chip/chip.group'
import { IconButton } from '../icon-button/icon-button'
import { Menu } from '../menu/menu'
import { fieldBox, textFieldGroup, textFieldIcon, textFieldInput, textFieldInputEnd, textFieldInputStart, textFieldVars } from '../text-field/text-field.variants'
import { useBarHeight, useCover, useFitting } from './data-table.hooks'
import type { DataTableMessages } from './data-table.messages'
import type { DataTableBulkAction, DataTableStatus } from './data-table.types'
import { bulkAction, bulkActions, bulkBar, bulkCount, chipCount, chipSet, search } from './data-table.variants'

/**
 * list: one item for each row. tablet: the table with the most important columns, from the `place` of each column. table: the
 * table with all its columns. On paper, the tablet layout is the table.
 */
export type DataTableLayout = 'table' | 'tablet' | 'list'
/** The tablet layout has the toolbar, the header, and the footer of the table. */
export type DataTableForm = Exclude<DataTableLayout, 'tablet'>

interface SearchProps {
  label: string
  placeholder?: string
  value: string
  onChange: (value: string) => void
  layout: DataTableForm
}

/**
 * The search field. It has the look of a Text field, but its label is for assistive technology only: the icon and the
 * place in the toolbar show its use.
 */
export function SearchField({ label, placeholder, value, onChange, layout }: SearchProps) {
  return (
    <label data-mono="text-field" data-part="search" className={cx(textFieldVars, fieldBox, textFieldGroup, search[layout])}>
      <span aria-hidden="true" className={textFieldIcon}>
        <IconSearch />
      </span>
      <input
        type="search"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        spellCheck={false}
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cx(textFieldInput, textFieldInputStart.addOn, textFieldInputEnd.edge)}
      />
    </label>
  )
}

interface StatusFilterProps {
  /** The name of the group: the header of the status column. */
  label: string
  all: string
  statuses: readonly DataTableStatus[]
  value: string | null
  onChange: (value: string | null) => void
  /** The counts, or undefined when the table does not know them (data-table/stale). */
  counts?: Readonly<Record<string, number>>
  format: (value: number) => string
  layout: DataTableForm
}

/** The chips of the statuses. One status applies at a time, and All removes it (data-table/filter). */
export function StatusFilter({ label, all, statuses, value, onChange, counts, format, layout }: StatusFilterProps) {
  const chip = (key: string, text: string, on: boolean, next: string | null) => (
    <Chip key={key} pressed={on} onPressedChange={() => onChange(on ? null : next)}>
      {text}
      {counts ? (
        <>
          {' '}
          <span className={chipCount}>{format(counts[key] ?? 0)}</span>
        </>
      ) : null}
    </Chip>
  )
  return (
    <ChipGroup label={label} className={layout === 'list' ? chipSet : undefined}>
      {chip('all', all, value === null, null)}
      {statuses.map((s) => chip(s.value, typeof s.filter === 'string' ? s.filter : s.label, value === s.value, s.value))}
    </ChipGroup>
  )
}

interface BulkBarProps {
  text: DataTableMessages
  selected: readonly string[]
  actions: readonly DataTableBulkAction[]
  onClear: () => void
  layout: DataTableForm
}

/** The bulk bar: the count, the actions, and Clear selection. The announcer of the table tells the count. */
export function BulkBar({ text, selected, actions, onClear, layout }: BulkBarProps): ReactNode {
  const bar = useRef<HTMLDivElement>(null)
  useCover(bar, layout === 'list')
  useBarHeight(bar, layout === 'list')
  const row = useRef<HTMLDivElement>(null)
  const fit = useFitting(row, actions.length)
  const rest = actions.slice(fit)
  // data-table/focus-stays: with less space, an action goes into the menu, and with more space, the menu goes away. If the
  // control that goes away has the focus, the control at the end of the row gets it.
  const focused = useRef<Element | null>(null)
  useLayoutEffect(() => {
    if (!focused.current || (focused.current.isConnected && !focused.current.closest('[data-away]'))) return
    focused.current = null
    const last = row.current?.lastElementChild
    ;(last?.querySelector('button') ?? (last as HTMLElement | null | undefined))?.focus({ preventScroll: true })
  }, [fit])
  // The menu has one place for an action that removes data: the last one, after a separator.
  const removes = rest.length > 1 ? rest.findLast((action) => action.destructive) : undefined
  const item = ({ label, icon, onSelect }: DataTableBulkAction) => ({ label, icon, onSelect: () => onSelect(selected) })
  return (
    <div ref={bar} role="region" aria-label={text.bulkActions} data-part="bulk-bar" className={bulkBar[layout]}>
      <bdi className={bulkCount}>{text.selected(selected.length)}</bdi>
      <div
        ref={row}
        data-part="bulk-actions"
        // The menu is in a portal, but its events come here too.
        onFocus={(event) => {
          focused.current = event.target
        }}
        onBlur={() => {
          focused.current = null
        }}
        className={bulkActions}
      >
        {actions.map((action, i) => (
          <Button
            // An action can get a new label, for example "Exporting": its button stays and keeps the focus. With a different
            // number of actions, each button is new. Thus the focus never stays on a button that now has a different action.
            key={`${actions.length} ${i}`}
            variant={action.destructive ? 'destructive' : 'secondary'}
            startIcon={action.icon}
            onClick={() => action.onSelect(selected)}
            data-away={i < fit ? undefined : ''}
            className={bulkAction}
          >
            {action.label}
          </Button>
        ))}
        {rest.length > 0 ? (
          <Menu
            label={text.moreActions}
            icon={<IconMore />}
            variant="secondary"
            items={rest.filter((action) => action !== removes).map(item)}
            destructive={removes && item(removes)}
          />
        ) : null}
      </div>
      {layout === 'table' ? (
        <Button variant="ghost" onClick={onClear}>
          {text.clearSelection}
        </Button>
      ) : (
        // One row has no space for this text on a phone: the actions would have less than 50 px at a width of 320 px.
        <IconButton label={text.clearSelection} icon={<IconClose />} onClick={onClear} />
      )}
    </div>
  )
}
