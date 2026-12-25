// The page of the Command menu: the button and the keys that open it, a command that opens a dialog, and commands from a server.
import { useEffect, useState } from 'react'
import { Button } from '@monorithm/react/components/button'
import { type CommandMenuGroup, CommandMenu } from '@monorithm/react/components/command-menu'
import { Dialog } from '@monorithm/react/components/dialog'
import { IconBox, IconDelete, IconDocument, IconLink, IconPlus, IconSearch, IconSettings, IconUser } from '@monorithm/react/icons'

export const title = 'Command menu'
export const group = 'Overlays'

export default function CommandMenuPage() {
  const [last, setLast] = useState('None')
  const [asks, setAsks] = useState(false)
  const go = (name: string) => () => setLast(name)
  const groups: readonly CommandMenuGroup[] = [
    {
      label: 'Pages',
      commands: [
        { id: 'orders', label: 'Orders', icon: <IconBox />, detail: '3 new', keywords: 'sales', onSelect: go('Orders') },
        { id: 'profile', label: 'Profile', icon: <IconUser />, detail: 'Options', keywords: 'account name', onSelect: go('Profile') },
        { id: 'options', label: 'Options of the workspace', icon: <IconSettings />, keywords: 'settings preferences', onSelect: go('Options') },
      ],
    },
    {
      label: 'Actions',
      commands: [
        { id: 'create', label: 'Create a report', icon: <IconPlus />, shortcut: 'C', keywords: 'new add', onSelect: go('Create a report') },
        { id: 'copy', label: 'Copy the link of this page', icon: <IconLink />, onSelect: go('Copy the link') },
        { id: 'delete', label: 'Delete the report', icon: <IconDelete />, keywords: 'remove', onSelect: () => setAsks(true) },
      ],
    },
  ]
  return (
    <div className="flex flex-col items-start gap-4 p-10 text-mono-body text-mono-fg">
      <CommandMenu
        groups={groups}
        trigger={
          <Button variant="outline" startIcon={<IconSearch />}>
            Search
          </Button>
        }
      />
      <p className="text-mono-fg-2">Press Ctrl K, Command K, or the / key. The last command: {last}</p>
      <Server />
      <Dialog
        open={asks}
        onOpenChange={setAsks}
        variant="destructive"
        title="Delete the report?"
        description="You cannot get the report back."
        confirmLabel="Delete report"
        cancelLabel="Keep report"
        onConfirm={go('Delete the report')}
      />
    </div>
  )
}

const files = ['Budget', 'Invoice', 'Meeting notes', 'Price list', 'Project plan', 'Travel costs']

/** The commands come from a server after 600 ms: a spinner replaces the search icon. */
function Server() {
  const [query, setQuery] = useState('')
  const [found, setFound] = useState(files)
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    setLoading(true)
    const timer = setTimeout(() => {
      setFound(files.filter((file) => file.toLowerCase().includes(query.trim().toLowerCase())))
      setLoading(false)
    }, 600)
    return () => clearTimeout(timer)
  }, [query])
  return (
    <CommandMenu
      groups={[{ label: 'Files', commands: found.map((file) => ({ id: file, label: file, icon: <IconDocument />, onSelect: () => undefined })) }]}
      trigger={<Button variant="ghost">Find a file on the server</Button>}
      openKeys="none"
      filter={false}
      loading={loading}
      onQueryChange={setQuery}
      messages={{ label: 'Find a file', search: 'The name of the file' }}
    />
  )
}
