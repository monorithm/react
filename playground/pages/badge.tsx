// The page of the Badge: each tone, the outline, the dot, and the count.
import { Badge, BadgeCount, type BadgeLook } from '@monorithm/react/components/badge'

export const title = 'Badge'
export const group = 'Display'

const samples: [BadgeLook, string][] = [
  [{ tone: 'neutral' }, 'Draft'],
  [{ variant: 'outline' }, 'Guest'],
  [{ tone: 'info' }, 'In review'],
  [{ tone: 'success' }, 'Paid'],
  [{ tone: 'warning' }, 'Low stock'],
  [{ tone: 'danger' }, 'Failed'],
  [{ tone: 'highlight' }, 'New'],
]

export default function BadgePage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-2">
        {samples.map(([look, text]) => (
          <Badge key={text} {...look}>
            {text}
          </Badge>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {samples.map(([look, text]) => (
          <Badge key={text} {...look} dot>
            {text}
          </Badge>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <BadgeCount value={3} />
        <BadgeCount value={12} />
        <BadgeCount value={120} max={99} />
        <BadgeCount value={24} max={99} variant="quiet" label={(n) => `${n} items`} />
      </div>
    </div>
  )
}
