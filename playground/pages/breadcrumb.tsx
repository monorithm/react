// The page of the Breadcrumb: two levels, an icon, and a long name.
import { Breadcrumb } from '@monorithm/react/components/breadcrumb'
import { IconStore } from '@monorithm/react/icons'
import { Section } from '../section'

export const title = 'Breadcrumb'
export const group = 'Navigation'

export default function BreadcrumbPage() {
  return (
    <>
      <Section title="The area and the page">
        <Breadcrumb items={[{ label: 'Sales', href: '#breadcrumb', icon: <IconStore /> }, { label: 'Overview' }]} />
      </Section>
      <Section title="Three levels">
        <Breadcrumb label="Path of the order" items={[{ label: 'Sales', href: '#breadcrumb' }, { label: 'Orders', href: '#breadcrumb' }, { label: 'Order 1047' }]} />
      </Section>
      <Section title="A long name in a narrow header">
        <div className="w-80 max-w-full">
          <Breadcrumb label="Path of the item" items={[{ label: 'An area with a very long name', href: '#breadcrumb' }, { label: 'The current page' }]} />
        </div>
      </Section>
    </>
  )
}
