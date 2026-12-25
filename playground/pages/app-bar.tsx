// The page of the App bar: the header of the web shell, and the two bars of the phone layout.
import { AppBar } from '@monorithm/react/components/app-bar'
import { AvatarButton } from '@monorithm/react/components/avatar'
import { Breadcrumb } from '@monorithm/react/components/breadcrumb'
import { IconButton } from '@monorithm/react/components/icon-button'
import { IconFilter, IconMore, IconSearch, IconSidebar } from '@monorithm/react/icons'
import { Section } from '../section'

export const title = 'App bar'
export const group = 'Navigation'

export default function AppBarPage() {
  return (
    <>
      <Section title="The header of the web shell">
        <AppBar
          start={<IconButton label="Toggle sidebar" icon={<IconSidebar />} />}
          end={
            <>
              <IconButton variant="round" label="Search" icon={<IconSearch />} />
              <AvatarButton name="Ama Mensah" />
            </>
          }
        >
          <Breadcrumb items={[{ label: 'Sales', href: '#app-bar' }, { label: 'Overview' }]} />
        </AppBar>
      </Section>
      <Section title="A primary screen of a phone">
        <div data-density="touch" className="w-90">
          <AppBar
            variant="primary"
            headingLevel={2}
            title="Orders"
            end={
              <>
                <IconButton label="Search orders" icon={<IconSearch />} />
                <IconButton label="Filter orders" icon={<IconFilter />} />
              </>
            }
          />
        </div>
      </Section>
      <Section title="A detail screen of a phone">
        <div data-density="touch" className="flex w-90 flex-col gap-4">
          <AppBar variant="detail" headingLevel={2} title="Order 1047" backLabel="Back to Orders" onBack={() => {}} end={<IconButton label="More actions" icon={<IconMore />} />} />
          <AppBar variant="detail" headingLevel={2} title="A long title of a screen that does not fit in the width of the bar" backLabel="Back to Orders" onBack={() => {}} />
        </div>
      </Section>
    </>
  )
}
