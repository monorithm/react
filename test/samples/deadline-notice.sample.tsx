// The sample of the deadline notice for the test of the full package (src/package.test.tsx).
import { DeadlineNotice } from '@monorithm/react/components/deadline-notice'
import type { Samples } from '../sample'

export const samples: Samples = {
  DeadlineNotice: (props) => (
    <DeadlineNotice
      {...props}
      deadline="2026-11-25T12:00:00Z"
      now={Date.UTC(2026, 10, 20)}
      title={(date) => `Send it before ${date}`}
      locale="en"
      timeZone="UTC"
    />
  ),
}
