import { Switch } from '@monorithm/react/components/switch'
import { Section } from '../section'

export const title = 'Switch'
export const group = 'Inputs'

export default function SwitchPage() {
  return (
    <Section title="States" column>
      <Switch label="Alerts" help="A message for each new comment" defaultChecked />
      <Switch label="Weekly summary" />
      <Switch label="Monthly summary" error="The change did not apply. Try again" />
      <Switch label="Location" disabled disabledReason="The system does not permit the location" />
      <Switch label="Backup" defaultChecked disabled disabledReason="Your organization controls this option" />
    </Section>
  )
}
