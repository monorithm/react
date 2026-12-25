// The page of the Deadline notice: each state, a different time zone, and a limit that ends while the page is open.
import { useState } from 'react'
import { DeadlineNotice } from '@monorithm/react/components/deadline-notice'

export const title = 'Deadline notice'
export const group = 'Display'

const HOUR = 3_600_000

export default function DeadlineNoticePage() {
  const [start] = useState(() => Date.now())
  const before = (date: string) => `Send the evidence before ${date}`
  return (
    <div className="flex max-w-120 flex-col gap-3">
      <DeadlineNotice deadline={start + 6 * 24 * HOUR} showTime={false} title={(date) => `Confirm the return before ${date}`} reference="Order 10421" />
      <DeadlineNotice deadline={start + 47 * HOUR} title={before} reference="Order 10433" action={{ label: 'Send evidence' }} />
      <DeadlineNotice deadline={start + 5.5 * HOUR} title={before} action={{ label: 'Send evidence' }} />
      <DeadlineNotice deadline={start + 90_000} title={(date) => `This limit ends soon, on ${date}`} action={{ label: 'Confirm' }} />
      <DeadlineNotice deadline={start - 48 * HOUR} title={before} endedTitle={(date) => `The time to confirm ended on ${date}`} reference="Order 10398" action={{ label: 'Confirm' }} />
      <DeadlineNotice deadline={start + 72 * HOUR} title={(date) => `Pay before ${date}`} timeZone="Asia/Tokyo" />
    </div>
  )
}
