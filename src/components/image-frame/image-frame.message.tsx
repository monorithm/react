// The message of the Image frame (contract: ir/contracts/image-frame.json): a failed image, or an image that the media
// processing prepares. In a small frame, only the action or the spinner shows (image-frame/failed).
import type { Ref } from 'react'
import { IconImage, IconRetry } from '@monorithm/react/icons'
import { Button } from '../button/button'
import { Spinner } from '../progress/progress.spinner'
import { frameActionIcon, frameActionLabel, frameMessage, frameSign, frameSpinner, frameWide } from './image-frame.variants'

export function FailedMessage({ text, action, onRetry, actionRef }: { text: string; action: string; onRetry: () => void; actionRef: Ref<HTMLButtonElement> }) {
  return (
    <span data-part="message" className={frameMessage}>
      <span aria-hidden="true" data-part="sign" className={frameSign}>
        <IconImage />
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round">
          <path d="M3 3l18 18" />
        </svg>
      </span>
      <span data-part="text" className={frameWide}>
        {text}
      </span>
      {/* image-frame/retry: the action loads the image again. */}
      <Button ref={actionRef} size="sm" onClick={onRetry}>
        <IconRetry className={frameActionIcon} />
        <span className={frameActionLabel}>{action}</span>
      </Button>
    </span>
  )
}

export function ProcessingMessage({ text }: { text: string }) {
  return (
    <span data-part="message" className={frameMessage}>
      <span className={frameSpinner}>
        {/* The announcer of the spinner tells the text one time. */}
        <Spinner label={text} />
      </span>
      <span data-part="text" aria-hidden="true" className={frameWide}>
        {text}
      </span>
    </span>
  )
}
