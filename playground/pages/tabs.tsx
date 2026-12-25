import { type TabsItem, Tabs } from '@monorithm/react/components/tabs'
import { Section } from '../section'

export const title = 'Tabs'
export const group = 'Navigation'

const tabs: TabsItem[] = [
  { value: 'files', label: 'Files', count: 24, panel: <p className="py-(--mono-space-4)">24 files.</p> },
  { value: 'photos', label: 'Photos', count: 1208, panel: <p className="py-(--mono-space-4)">1,208 photos.</p> },
  { value: 'about', label: 'About', panel: <p className="py-(--mono-space-4)">A short text.</p> },
  { value: 'admin', label: 'Members', panel: null, disabled: true, disabledReason: 'Only an owner can see the members' },
]

export default function TabsPage() {
  return (
    <>
      <Section title="Default" column>
        <Tabs label="Folder" tabs={tabs} />
      </Section>
      <Section title="TV" column>
        <Tabs label="Folder on a TV" size="tv" tabs={tabs} />
      </Section>
    </>
  )
}
