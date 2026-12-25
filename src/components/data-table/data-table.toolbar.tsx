// The toolbar and the bulk bar of the Data table (data-table/filter, data-table/search, data-table/bulk).
import type { ReactNode } from 'react'
import { IconClose, IconSearch } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { Button } from '../button/button'
import { Chip } from '../chip/chip'
import { ChipGroup } from '../chip/chip.group'
import { IconButton } from '../icon-button/icon-button'
import { fieldBox, textFieldGroup, textFieldIcon, textFieldInput, textFieldInputEnd, textFieldInputStart, textFieldVars } from '../text-field/text-field.variants'
import type { DataTableMessages } from './data-table.messages'
import type { DataTableBulkAction, DataTableStatus } from './data-table.types'
import { bulkActions, bulkBar, bulkCount, chipCount, chipSet, search, spacer } from './data-table.variants'

export type DataTableLayout = 'table' | 'list'

interface SearchProps {
  label: string
  placeholder?: string
  value: string
  onChange: (value: string) => void
  layout: DataTableLayout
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
  layout: DataTableLayout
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
  layout: DataTableLayout
}

/** The bulk bar: the count, the actions, and Clear selection. The announcer of the table tells the count. */
export function BulkBar({ text, selected, actions, onClear, layout }: BulkBarProps): ReactNode {
  return (
    <div role="region" aria-label={text.bulkActions} data-part="bulk-bar" className={bulkBar[layout]}>
      <bdi className={bulkCount}>{text.selected(selected.length)}</bdi>
      {layout === 'table' ? <span className={spacer} /> : null}
      <div data-part="bulk-actions" className={bulkActions[layout]}>
        {actions.map((action) => (
          <Button
            key={action.label}
            variant={action.destructive ? 'destructive' : 'secondary'}
            startIcon={action.icon}
            onClick={() => action.onSelect(selected)}
          >
            {action.label}
          </Button>
        ))}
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
