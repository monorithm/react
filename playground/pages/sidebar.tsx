// The page of the Sidebar: two groups, a count, a dot, a disabled destination, and a long label.
import { useState } from 'react'
import { Sidebar, type SidebarGroup } from '@monorithm/react/components/sidebar'
import { IconBox, IconChart, IconHome, IconMessage, IconSettings, IconTag, IconWallet } from '@monorithm/react/icons'
import { Section } from '../section'

export const title = 'Sidebar'
export const group = 'Navigation'

const groups: SidebarGroup[] = [
  {
    label: 'Sell',
    destinations: [
      { value: 'overview', label: 'Overview', icon: <IconChart />, href: '#sidebar' },
      { value: 'orders', label: 'Orders', icon: <IconBox />, href: '#sidebar', count: 12 },
      { value: 'products', label: 'Products', icon: <IconTag />, href: '#sidebar' },
      { value: 'payouts', label: 'Payouts', icon: <IconWallet />, disabled: true, disabledReason: 'Verify the account first' },
    ],
  },
  {
    label: 'Page',
    destinations: [
      { value: 'messages', label: 'Messages', icon: <IconMessage />, href: '#sidebar', dot: 'New items' },
      { value: 'home', label: 'The public page of the account', icon: <IconHome />, href: '#sidebar' },
      { value: 'settings', label: 'Settings', icon: <IconSettings />, href: '#sidebar' },
    ],
  },
]

export default function SidebarPage() {
  const [current, setCurrent] = useState('overview')
  return (
    <Section title="Two groups">
      <Sidebar label="Sample" groups={groups} current={current} onSelect={setCurrent} className="h-120" />
    </Section>
  )
}
