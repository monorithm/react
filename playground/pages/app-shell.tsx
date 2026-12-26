// The page of the App shell. The width of the window sets the layout, thus each sample is in a frame with its own window.
import { type ReactNode, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AppBar } from '@monorithm/react/components/app-bar'
import { AppShell, type AppShellGroup, AppShellPageHead, AppShellToggle, changePage } from '@monorithm/react/components/app-shell'
import { AvatarButton } from '@monorithm/react/components/avatar'
import { Breadcrumb } from '@monorithm/react/components/breadcrumb'
import { Button } from '@monorithm/react/components/button'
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
    // The rule of the App shell is also in this head, and it stays there.
    const copy = () => {
      inner.title = label
      for (const old of inner.head.querySelectorAll('[data-copy]')) old.remove()
      for (const node of document.head.querySelectorAll('style, link[rel="stylesheet"]')) {
        const own = node.cloneNode(true) as HTMLElement
        own.dataset.copy = ''
        inner.head.append(own)
      }
      for (const { name, value } of document.documentElement.attributes) if (name !== 'style') inner.documentElement.setAttribute(name, value)
    }
    copy()
    setBody(inner.body)
    const observer = new MutationObserver(copy)
    observer.observe(document.documentElement, { attributes: true })
    observer.observe(document.head, { childList: true })
    return () => observer.disconnect()
  }, [frame, label])
  return (
    <div className="relative w-full overflow-x-auto" tabIndex={0} role="region" aria-label={label}>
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
        // Each sample is in a frame, thus the change is in the document of the frame.
        changePage(() => setCurrent(value), event.currentTarget.ownerDocument)
      }}
      detail={detail}
      header={
        <AppBar
          start={<AppShellToggle />}
          end={
            <>
              {search}
              <AvatarButton name="Alex Kim" />
            </>
          }
        >
          <Breadcrumb items={[{ label: 'Sales', href: '#app-shell' }, { label: name }]} />
        </AppBar>
      }
      phoneHeader={
        detail ? (
          <AppBar variant="detail" title="Order 1047" backLabel="Back to Orders" onBack={() => {}} end={<IconButton label="More actions" icon={<IconMore />} />} />
        ) : (
          <AppBar variant="primary" title={name} end={search} />
        )
      }
    >
      <div className="flex flex-col gap-(--mono-space-4)">
        <AppShellPageHead title={name} text="One line of text about this page." actions={<Button variant="outline">Export</Button>} />
        <KeyValueList items={Array.from({ length: 24 }, (_, i) => ({ label: `Order ${1048 - i}`, value: `${(i % 4) + 2} items` }))} />
      </div>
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
