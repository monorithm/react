import { useState } from 'react'
import { Checkbox } from '@monorithm/react/components/checkbox'
import { Section } from '../section'

export const title = 'Checkbox'
export const group = 'Inputs'

const names = ['Photos', 'Videos', 'Documents']

export default function CheckboxPage() {
  const [on, setOn] = useState<string[]>(['Photos'])
  return (
    <>
      <Section title="States" column>
        <Checkbox label="Send me a copy" help="To the address of your account" defaultChecked />
        <Checkbox label="Remember this device" />
        <Checkbox label="I accept the terms" required />
        <Checkbox label="I read the notice" required error="Read the notice, then select this option" />
        <Checkbox label="Share the usage data" disabled disabledReason="Your organization controls this option" />
      </Section>
      <Section title="Mixed" column>
        <Checkbox
          label="All files"
          help={`${on.length} of ${names.length} selected`}
          checked={on.length === names.length}
          mixed={on.length > 0 && on.length < names.length}
          onCheckedChange={(all) => setOn(all ? names : [])}
        />
        {names.map((name) => (
          <Checkbox key={name} nested label={name} checked={on.includes(name)} onCheckedChange={(yes) => setOn((list) => (yes ? [...list, name] : list.filter((n) => n !== name)))} />
        ))}
      </Section>
    </>
  )
}
