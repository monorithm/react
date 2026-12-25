// The sample of the date range picker for the test of the full package (src/package.test.tsx).
import { DateRangePicker } from '@monorithm/react/components/date-range-picker'
import type { Samples } from '../sample'

export const samples: Samples = {
  DateRangePicker: { field: true, render: (props) => <DateRangePicker {...props} label="Period" locale="en" today="2026-11-20" /> },
}
