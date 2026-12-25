// The Document row of the language (contract: ir/contracts/document-row.json): one file in a list, with its type, its
// size, its state, and its actions. The app gives the state. The tokens and the geometry of the contract give the look
// (document-row.variants.ts, components.css).
import { Children, type CSSProperties, Fragment, isValidElement, type ReactNode, type Ref, useImperativeHandle, useRef, useState } from 'react'
import { nearestFocusable, useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { IconClose, IconDownload, IconRetry, IconView } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { withMessages } from '@monorithm/react/lib/with-messages'
import { Button } from '../button/button'
import { IconButton } from '../icon-button/icon-button'
import { Spinner } from '../progress/progress.spinner'
import { fileType, formatAmount, formatFileSize, formatPercent, isViewable, uploadFraction } from './document-row.format'
import { type DocumentRowMessages, ENGLISH } from './document-row.messages'
import { FileName, TextScale } from './document-row.name'
import * as look from './document-row.variants'

/** The state of a file. The app changes it. */
type DocumentState =
  | { state?: 'ready'; error?: never; uploaded?: never }
  /** uploaded: the bytes that the server has. size: the total (document-row/uploading). */
  | { state: 'uploading'; uploaded: number; size: number; error?: never }
  | { state: 'examining'; error?: never; uploaded?: never }
  /** error: the problem and the types that the user can use (document-row/refused). */
  | { state: 'refused'; error: ReactNode; uploaded?: never }
  /** error: the problem. The default tells that the upload did not complete (document-row/failed). */
  | { state: 'failed'; error?: ReactNode; uploaded?: never }

export type DocumentRowProps = DocumentState & {
  /** The file name with its extension (document-row/name-cut). */
  name: string
  /** The type, for example "PDF" or a word in the language of the user. The default is the extension of the name. */
  type?: string
  /** The size in bytes. 1 KB is 1,000 bytes. */
  size?: number
  /** One more fact, for example "3 pages" (document-row/details). */
  details?: string
  /** Opens the file in the viewer. The action shows only for PDF files and images (document-row/view). */
  onView?: () => void
  onDownload?: () => void
  /** Cancels the upload. */
  onCancel?: () => void
  /** Starts a failed upload again. */
  onRetry?: () => void
  /** Removes a refused or a failed file from the list. */
  onRemove?: () => void
  /** The locale of the numbers, for example "ar-EG". The default is the locale of the runtime. */
  locale?: Intl.LocalesArgument
  /** The texts in the language of the user. A text that you do not give is English. */
  messages?: Partial<DocumentRowMessages>
  id?: string
  className?: string
  'aria-describedby'?: string
  /** The group. The data attributes also go to it. */
  ref?: Ref<HTMLDivElement>
}

/** Between two facts. Each fact has its own direction, thus the sequence follows the layout. */
const DOT = ' \u00b7 '

/** The part of a row that takes the focus: its first action, or the row. The row is not a stop of the Tab key. */
function rowStop(row: HTMLElement | null): HTMLElement | null {
  const action = row?.querySelector<HTMLElement>('[data-part=actions] button')
  if (action || !row) return action ?? null
  row.tabIndex = -1
  return row
}

export function DocumentRow({
  name,
  type = fileType(name),
  size,
  details,
  state = 'ready',
  error,
  uploaded = 0,
  onView,
  onDownload,
  onCancel,
  onRetry,
  onRemove,
  locale,
  messages: own,
  id,
  className,
  'aria-describedby': description,
  ref,
  ...data
}: DocumentRowProps) {
  const messages = withMessages(ENGLISH, own)
  const root = useRef<HTMLDivElement>(null)
  useImperativeHandle(ref, () => root.current as HTMLDivElement, [])
  // The actions change with the state. When the action with the focus goes away, the focus goes to the first action of the
  // new state, or to the row.
  useKeptFocus(root, () => rowStop(root.current))
  // document-row/announce: a row is a live region from its first file in progress, also when the user replaces a file that is
  // ready. A row that is always ready is not: a list can have many of them.
  const [live, setLive] = useState(state !== 'ready')
  if (!live && state !== 'ready') setLive(true)
  const facts = [type, size === undefined ? '' : formatFileSize(size, { locale }), details].filter(Boolean)
  const problem = state === 'refused' || state === 'failed'
  const total = size ?? 0
  const fraction = uploadFraction(uploaded, total)
  const amount = messages.amount(formatPercent(fraction, locale), ...formatAmount(uploaded, total, { locale }))

  return (
    // document-row/role: a group with the file name. DocumentList puts it in a list.
    <div
      {...data}
      ref={root}
      id={id}
      data-mono="document-row"
      data-state={state}
      role="group"
      aria-label={name}
      aria-describedby={description}
      className={cx(look.row, className)}
    >
      <span aria-hidden="true" data-part="page" className={cx(look.page, problem && look.pageRefused)}>
        {type.slice(0, 4)}
      </span>
      <TextScale data-part="text" role={live ? 'status' : undefined} aria-atomic={live || undefined} className={look.text} contentClass={look.textLines}>
        <FileName name={name} className={look.name} />
        {state === 'uploading' ? (
          // document-row/announce: the changes of the amount are not in the live region.
          <span data-part="uploading" aria-live="off" className={look.uploading}>
            <span
              role="progressbar"
              aria-label={messages.uploadingName(name)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.floor(fraction * 100)}
              aria-valuetext={amount}
              data-part="bar"
              className={look.barTrack}
            >
              <span style={{ '--document-fraction': fraction } as CSSProperties} className={look.barFill} />
            </span>
            <bdi aria-hidden="true" data-part="amount" className={look.amount}>
              {amount}
            </bdi>
          </span>
        ) : state === 'examining' ? (
          <span data-part="details" className={look.examining}>
            <Spinner label={null} />
            <span className={look.examiningText}>{messages.examining}</span>
          </span>
        ) : problem ? (
          <span data-part="message" className={look.message}>
            <bdi>{error ?? messages.failed}</bdi>
          </span>
        ) : (
          <span data-part="details" className={look.details}>
            {facts.map((fact, i) => (
              <Fragment key={i}>
                {i ? DOT : null}
                <bdi>{fact}</bdi>
              </Fragment>
            ))}
          </span>
        )}
      </TextScale>
      <span data-part="actions" className={cx(look.actions, state === 'ready' && look.actionsReady)}>
        {state === 'ready' && onView && (isViewable(type.toUpperCase()) || isViewable(fileType(name))) ? <IconButton label={messages.viewName(name)} icon={<IconView />} onClick={onView} /> : null}
        {state === 'ready' && onDownload ? <IconButton label={messages.downloadName(name)} icon={<IconDownload />} onClick={onDownload} /> : null}
        {state === 'uploading' && onCancel ? <IconButton label={messages.cancelName(name)} icon={<IconClose />} onClick={onCancel} /> : null}
        {state === 'failed' && onRetry ? <IconButton label={messages.retryName(name)} icon={<IconRetry />} onClick={onRetry} /> : null}
        {problem && onRemove ? (
          <Button variant="ghost" size="sm" aria-label={messages.removeName(name)} onClick={onRemove}>
            {messages.remove}
          </Button>
        ) : null}
      </span>
    </div>
  )
}

export interface DocumentListProps {
  /** The name of the list, for example "Statements" (document-row/role). */
  label: string
  /** The rows: DocumentRow elements, each with a key. */
  children: ReactNode
  id?: string
  className?: string
  'aria-describedby'?: string
  /** The list. The data attributes also go to it. */
  ref?: Ref<HTMLUListElement>
}

/** The list of the rows, with a line between two rows. */
export function DocumentList({ label, children, id, className, 'aria-describedby': description, ref, ...data }: DocumentListProps) {
  const root = useRef<HTMLUListElement>(null)
  useImperativeHandle(ref, () => root.current as HTMLUListElement, [])
  // The app removes the row that has the focus, for example at the action Remove. The focus goes to the next row, then to
  // the previous row, and then out of the list.
  const last = useRef(0)
  useKeptFocus(root, () => {
    const rows = [...(root.current?.children ?? [])]
    const row = (rows[last.current] ?? rows.at(-1))?.querySelector<HTMLElement>('[data-mono=document-row]')
    return row ? rowStop(row) : root.current && nearestFocusable(root.current)
  })
  return (
    // The list has the geometry of the row too, for the line between two rows. role="list": Safari removes the list role
    // from a list with no bullets.
    <ul
      {...data}
      ref={root}
      id={id}
      role="list"
      data-mono="document-row"
      data-part="list"
      aria-label={label}
      aria-describedby={description}
      onFocus={(event) => {
        last.current = [...event.currentTarget.children].findIndex((item) => item.contains(event.target))
      }}
      className={cx(look.list, className)}
    >
      {Children.map(children, (child) =>
        isValidElement(child) ? (
          <li key={child.key} className={look.item}>
            {child}
          </li>
        ) : null,
      )}
    </ul>
  )
}
