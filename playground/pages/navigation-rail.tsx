// The page of the Navigation rail: five destinations with a count and a dot, and a disabled destination.
import { useState } from 'react'
import { NavigationRail, type NavigationRailDestination } from '@monorithm/react/components/navigation-rail'
import { IconBell, IconBox, IconExplore, IconHome, IconPlus, IconUser } from '@monorithm/react/icons'
import { Section } from '../section'

export const title = 'Navigation rail'
export const group = 'Navigation'

const destinations: NavigationRailDestination[] = [
  { value: 'home', label: 'Home', icon: <IconHome />, href: '#navigation-rail' },
  { value: 'explore', label: 'Explore', icon: <IconExplore />, href: '#navigation-rail' },
  { value: 'create', label: 'Create', icon: <IconPlus />, href: '#navigation-rail' },
  { value: 'orders', label: 'Orders', icon: <IconBox />, href: '#navigation-rail', count: 12 },
  { value: 'news', label: 'News', icon: <IconBell />, href: '#navigation-rail', dot: 'New items' },
  { value: 'me', label: 'Me', icon: <IconUser />, disabled: true, disabledReason: 'Sign in first' },
]

export default function NavigationRailPage() {
  const [current, setCurrent] = useState('home')
  return (
    <Section title="Six destinations">
      <NavigationRail label="Sample" destinations={destinations} current={current} onSelect={setCurrent} primary="create" className="h-125" />
    </Section>
  )
}
