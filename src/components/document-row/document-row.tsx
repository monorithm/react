// The Document row of the language (contract: ir/contracts/document-row.json): one file in a list, with its type, its
// size, its state, and its actions. The app gives the state. The tokens and the geometry of the contract give the look
// (document-row.variants.ts, components.css).
import { Children, type CSSProperties, isValidElement, type ReactNode, useState } from 'react'
import { IconClose, IconDownload, IconRetry, IconView } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { Button } from '../button/button'
import { IconButton } from '../icon-button/icon-button'
import { Spinner } from '../progress/progress.spinner'
import { fileType, formatAmount, formatFileSize, formatPercent, isViewable } from './document-row.format'
import { FileName } from './document-row.name'
import * as look from './document-row.variants'

/** The state of a file. The app changes it. */
type DocumentState =
  | { state?: 'ready'; message?: never; uploaded?: never }
  /** uploaded: the bytes that the server has. The size is the total (document-row/uploading). */
  | { state: 'uploading'; uploaded: number; message?: never }
  | { state: 'examining'; message?: never; uploaded?: never }
  /** message: the problem and the types that the user can use (document-row/refused). */
  | { state: 'refused'; message: ReactNode; uploaded?: never }
  /** message: the problem. The default tells that the upload did not complete (document-row/failed). */
  | { state: 'failed'; message?: ReactNode; uploaded?: never }

interface DocumentRowTexts {
  /** The name of the action, for example "View report.pdf" (document-row/action-name). */
  viewLabel?: (name: string) => string
  downloadLabel?: (name: string) => string
  cancelLabel?: (name: string) => string
  retryLabel?: (name: string) => string
  /** The visible text of the action. Its accessible name adds the file name. */
  removeLabel?: string
  /** The name of the bar, for example "Uploading report.pdf". */
  uploadingLabel?: (name: string) => string
  /** The amount, for example "40% / 96 of 240 KB" with a middle dot. */
  amountLabel?: (percent: string, uploaded: string, size: string) => string
  examiningLabel?: string
}

export type DocumentRowProps = DocumentState &
  DocumentRowTexts & {
    /** The file name with its extension (document-row/name-cut). */
    name: string
    /** The type, for example "PDF". The default is the extension of the name. */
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
    id?: string
    className?: string
  }

const DOT = ' \u00b7 '

export function DocumentRow(props: DocumentRowProps) {
  const { name, size, details, state = 'ready', message, uploaded = 0, onView, onDownload, onCancel, onRetry, onRemove, locale, id, className } = props
  const {
    viewLabel = (n) => `View ${n}`,
    downloadLabel = (n) => `Download ${n}`,
    cancelLabel = (n) => `Cancel the upload of ${n}`,
    retryLabel = (n) => `Try the upload of ${n} again`,
    removeLabel = 'Remove',
    uploadingLabel = (n) => `Uploading ${n}`,
    amountLabel = (percent, done, total) => `${percent}${DOT}${done} of ${total}`,
    examiningLabel = 'Examining the file',
  } = props
  const type = props.type ?? fileType(name)
  // document-row/announce: a row that starts with a file in progress is a live region. A row that is ready is not.
  const [live] = useState(state !== 'ready')
  const facts = [type, size === undefined ? '' : formatFileSize(size, { locale }), details].filter(Boolean).join(DOT)
  const fraction = size ? Math.min(uploaded / size, 1) : 0
  const problem = state === 'refused' || state === 'failed'

  return (
    // document-row/role: a group with the file name. DocumentList puts it in a list.
    <div id={id} data-mono="document-row" data-state={state} role="group" aria-label={name} className={cx(look.row, className)}>
      <span aria-hidden="true" data-part="page" className={cx(look.page, problem && look.pageRefused)}>
        {type.slice(0, 4)}
      </span>
      <span data-part="text" role={live ? 'status' : undefined} aria-atomic={live || undefined} className={look.text}>
        <FileName name={name} className={look.name} />
        {state === 'uploading' ? (
          // document-row/announce: the changes of the amount are not in the live region.
          <span data-part="uploading" aria-live="off" className={look.uploading}>
            <span
              role="progressbar"
              aria-label={uploadingLabel(name)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={size ? Math.floor(fraction * 100) : undefined}
              aria-valuetext={size ? amountLabel(formatPercent(fraction, locale), ...formatAmount(uploaded, size, { locale })) : undefined}
              data-part="bar"
              className={look.barTrack}
            >
              <span style={{ '--document-fraction': fraction } as CSSProperties} className={look.barFill} />
            </span>
            {size ? (
              <span aria-hidden="true" data-part="amount" className={look.amount}>
                {amountLabel(formatPercent(fraction, locale), ...formatAmount(uploaded, size, { locale }))}
              </span>
            ) : null}
          </span>
        ) : state === 'examining' ? (
          <span data-part="details" className={look.examining}>
            <Spinner label={null} />
            {examiningLabel}
          </span>
        ) : problem ? (
          <span data-part="message" className={look.message}>
            {message ?? 'The upload did not complete.'}
          </span>
        ) : (
          <span data-part="details" className={look.details}>
            {facts}
          </span>
        )}
      </span>
      <span data-part="actions" className={look.actions}>
        {state === 'ready' && onView && isViewable(type.toUpperCase()) ? <IconButton label={viewLabel(name)} icon={<IconView />} onClick={onView} /> : null}
        {state === 'ready' && onDownload ? <IconButton label={downloadLabel(name)} icon={<IconDownload />} onClick={onDownload} /> : null}
        {state === 'uploading' && onCancel ? <IconButton label={cancelLabel(name)} icon={<IconClose />} onClick={onCancel} /> : null}
        {state === 'failed' && onRetry ? <IconButton label={retryLabel(name)} icon={<IconRetry />} onClick={onRetry} /> : null}
        {problem && onRemove ? (
          <Button variant="ghost" size="sm" aria-label={`${removeLabel} ${name}`} onClick={onRemove}>
            {removeLabel}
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
}

/** The list of the rows, with a line between two rows. */
export function DocumentList({ label, children, id, className }: DocumentListProps) {
  return (
    // The list has the geometry of the row too, for the line between two rows. role="list": Safari removes the list role
    // from a list with no bullets.
    <ul id={id} role="list" data-mono="document-row" data-part="list" aria-label={label} className={cx(look.list, className)}>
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
