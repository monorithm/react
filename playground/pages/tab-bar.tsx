import { useState } from 'react'
import { TabBar, type TabBarDestinations } from '@monorithm/react/components/tab-bar'
import { IconBell, IconCreate, IconExplore, IconHome, IconUser } from '@monorithm/react/icons'
import { Section } from '../section'

export const title = 'Tab bar'
export const group = 'Navigation'

const destinations: TabBarDestinations = [
  { value: 'home', label: 'Home', icon: <IconHome />, href: '#tab-bar' },
  { value: 'explore', label: 'Explore', icon: <IconExplore />, href: '#tab-bar' },
  { value: 'create', label: 'Create', icon: <IconCreate />, href: '#tab-bar' },
  { value: 'news', label: 'News', icon: <IconBell />, href: '#tab-bar', count: 12 },
  { value: 'me', label: 'Me', icon: <IconUser />, href: '#tab-bar', dot: 'New items' },
]

export default function TabBarPage() {
  const [current, setCurrent] = useState('home')
  return (
    <>
      <Section title="Five destinations" column>
        <TabBar label="Main" destinations={destinations} current={current} onSelect={setCurrent} primary="create" />
      </Section>
      <Section title="A disabled destination" column>
        <TabBar
          label="Main, with a disabled destination"
          current="home"
          destinations={[destinations[0], destinations[1], { value: 'me', label: 'Me', icon: <IconUser />, disabled: true, disabledReason: 'Sign in first' }]}
        />
      </Section>
    </>
  )
}
