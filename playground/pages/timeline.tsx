// The page of the Timeline: a status in progress, a status at its start, and a completed status.
import { Timeline } from '@monorithm/react/components/timeline'

export const title = 'Timeline'
export const group = 'Display'

const steps = [
  { label: 'Paid', date: '26 Oct, 09:14' },
  { label: 'Processing', date: '26 Oct, 11:02' },
  { label: 'Shipped', date: '27 Oct, 08:30', note: 'with the courier' },
  { label: 'Delivered', date: 'Expected 28 Oct' },
]

export default function TimelinePage() {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,--spacing(56)),1fr))] gap-8">
      <Timeline label="Status of the first order" steps={steps} current={2} />
      <Timeline label="Status of the second order" steps={steps} current={0} />
      <Timeline label="Status of the third order" steps={[...steps.slice(0, 3), { label: 'Delivered', date: '28 Oct, 15:40' }]} current={4} />
    </div>
  )
}
