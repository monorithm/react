// The page of the Badge: each variant, the dot, and the count.
import { Badge, BadgeCount, type BadgeVariant } from '@monorithm/react/components/badge'

export const title = 'Badge'
export const group = 'Display'

const samples: [BadgeVariant, string][] = [
  ['neutral', 'Draft'],
  ['outline', 'Guest'],
  ['info', 'In review'],
  ['success', 'Paid'],
  ['warning', 'Low stock'],
  ['danger', 'Failed'],
  ['highlight', 'New'],
]

export default function BadgePage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-2">
        {samples.map(([variant, text]) => (
          <Badge key={variant} variant={variant}>
            {text}
          </Badge>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {samples.map(([variant, text]) => (
          <Badge key={variant} variant={variant} dot>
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
