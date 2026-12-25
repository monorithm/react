import { Avatar, AvatarButton, AvatarGroup } from '@monorithm/react/components/avatar'
import { samplePhoto, Section } from '../section'

export const title = 'Avatar'
export const group = 'Display'

const sizes = ['xs', 'sm', 'md', 'lg'] as const
const people = ['Sam Lee', 'Alex Kim', 'Robin Diaz', 'Jo Park', 'Kai Cruz'].map((name) => ({ name }))

export default function AvatarPage() {
  return (
    <>
      <Section title="Person">
        {sizes.map((size) => (
          <Avatar key={size} name="Sam Lee" size={size} />
        ))}
        {sizes.map((size) => (
          <Avatar key={size} name="Sam Lee" size={size} src={samplePhoto()} />
        ))}
      </Section>
      <Section title="Organization">
        {sizes.map((size) => (
          <Avatar key={size} name="North Studio" variant="organization" size={size} />
        ))}
      </Section>
      <Section title="With a handle">
        <Avatar name="Sam Lee" handle="@samlee" />
      </Section>
      <Section title="Button">
        <AvatarButton name="Sam Lee" />
        <AvatarButton name="Sam Lee" src={samplePhoto()} expanded />
        <AvatarButton name="Sam Lee" disabled disabledReason="Sign in first" />
      </Section>
      <Section title="Group">
        {sizes.map((size) => (
          <AvatarGroup key={size} items={people} total={128} noun="followers" size={size} />
        ))}
      </Section>
    </>
  )
}
