import { IconButton } from '@monorithm/react/components/icon-button'
import { IconBell, IconMore, IconSearch } from '@monorithm/react/icons'
import { Section } from '../section'

export const title = 'Icon button'
export const group = 'Actions'

const variants = ['ghost', 'outline', 'secondary', 'round', 'primary', 'destructive'] as const

export default function IconButtonPage() {
  return (
    <>
      {(['sm', 'md', 'lg'] as const).map((size) => (
        <Section key={size} title={`Size ${size}`}>
          {variants.map((variant) => (
            <IconButton key={variant} label={`Search, ${variant}`} variant={variant} size={size} icon={<IconSearch />} />
          ))}
        </Section>
      ))}
      <Section title="With a dot badge">
        <IconButton label="Notifications" badge="New items" icon={<IconBell />} />
        <IconButton label="Notifications" badge="New items" variant="round" icon={<IconBell />} />
      </Section>
      <Section title="Disabled">
        {variants.map((variant) => (
          <IconButton key={variant} label={`More, ${variant}`} variant={variant} disabled disabledReason="Select an item first" icon={<IconMore />} />
        ))}
      </Section>
    </>
  )
}
