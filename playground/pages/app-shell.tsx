// The page of the App shell. The width of the window sets the layout, thus each sample is in a frame with its own window.
import { type ReactNode, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AppBar } from '@monorithm/react/components/app-bar'
import { AppShell, type AppShellGroup, AppShellToggle } from '@monorithm/react/components/app-shell'
import { AvatarButton } from '@monorithm/react/components/avatar'
import { Breadcrumb } from '@monorithm/react/components/breadcrumb'
import { IconButton } from '@monorithm/react/components/icon-button'
import { KeyValueList } from '@monorithm/react/components/key-value-list'
import { IconBox, IconChart, IconHome, IconMessage, IconMore, IconSearch, IconSettings, IconTag, IconWallet } from '@monorithm/react/icons'
import { Section } from '../section'

export const title = 'App shell'
export const group = 'Navigation'

const groups: AppShellGroup[] = [
  {
    label: 'Sell',
    destinations: [
      { value: 'overview', label: 'Overview', icon: <IconChart />, href: '#app-shell' },
      { value: 'orders', label: 'Orders', icon: <IconBox />, href: '#app-shell', count: 12 },
      { value: 'products', label: 'Products', icon: <IconTag />, href: '#app-shell' },
      { value: 'payouts', label: 'Payouts', icon: <IconWallet />, href: '#app-shell', tabBar: false },
    ],
  },
  {
    label: 'Page',
    destinations: [
      { value: 'messages', label: 'Messages', icon: <IconMessage />, href: '#app-shell', dot: 'New items' },
      { value: 'home', label: 'Home', icon: <IconHome />, href: '#app-shell' },
      { value: 'settings', label: 'Settings', icon: <IconSettings />, href: '#app-shell', tabBar: false },
    ],
  },
]
const names = Object.fromEntries(groups.flatMap((g) => g.destinations).map((d) => [d.value, d.label]))
const search = <IconButton label="Search" icon={<IconSearch />} />

/** A frame with the styles and the axes of the playground. */
function Frame({ label, width, children }: { label: string; width: number; children: ReactNode }) {
  const [frame, setFrame] = useState<HTMLIFrameElement | null>(null)
  const [body, setBody] = useState<HTMLElement | null>(null)
  useEffect(() => {
    const inner = frame?.contentDocument
    if (!inner) return
    const copy = () => {
      inner.head.replaceChildren(...[...document.head.querySelectorAll('style, link[rel="stylesheet"]')].map((node) => node.cloneNode(true)))
      for (const { name, value } of document.documentElement.attributes) if (name !== 'style') inner.documentElement.setAttribute(name, value)
    }
    copy()
    setBody(inner.body)
    const observer = new MutationObserver(copy)
    observer.observe(document.documentElement, { attributes: true })
    observer.observe(document.head, { childList: true })
    return () => observer.disconnect()
  }, [frame])
  return (
    <div className="w-full overflow-x-auto">
      <iframe ref={setFrame} title={label} style={{ width, height: 560 }} className="rounded-mono-md border border-solid border-mono-line" />
      {body ? createPortal(children, body) : null}
    </div>
  )
}

function Shell({ detail = false }: { detail?: boolean }) {
  const [current, setCurrent] = useState('overview')
  const name = names[current] ?? ''
  return (
    <AppShell
      label="Sample"
      groups={groups}
      current={current}
      onSelect={(value, event) => {
        event.preventDefault()
        setCurrent(value)
      }}
      detail={detail}
      header={
        <AppBar
          start={<AppShellToggle />}
          end={
            <>
              {search}
              <AvatarButton name="Ama Mensah" />
            </>
          }
        >
          <Breadcrumb items={[{ label: 'Sales', href: '#app-shell' }, { label: name }]} />
        </AppBar>
      }
      phoneHeader={
        detail ? (
          <AppBar variant="detail" headingLevel={2} title="Order 1047" backLabel="Back to Orders" onBack={() => {}} end={<IconButton label="More actions" icon={<IconMore />} />} />
        ) : (
          <AppBar variant="primary" headingLevel={2} title={name} end={search} />
        )
      }
    >
      <KeyValueList items={Array.from({ length: 24 }, (_, i) => ({ label: `Order ${1048 - i}`, value: `${(i % 4) + 2} items` }))} />
    </AppShell>
  )
}

export default function AppShellPage() {
  return (
    <>
      <Section title="From 1024 px: the sidebar">
        <Frame label="A window of 1100 px" width={1100}>
          <Shell />
        </Frame>
      </Section>
      <Section title="From 768 to 1023 px: the rail">
        <Frame label="A window of 800 px" width={800}>
          <Shell />
        </Frame>
      </Section>
      <Section title="Below 768 px: the tab bar, and a detail screen">
        <Frame label="A window of 360 px" width={360}>
          <Shell />
        </Frame>
        <Frame label="A detail screen of 360 px" width={360}>
          <Shell detail />
        </Frame>
      </Section>
    </>
  )
}
