// The comments of a video in a bottom sheet, on top of the feed. The sheet opens at Half, and the video stays in view. A
// drag, the wheel, a key of the handle, or the focus of the comment input moves it to Full, and the list then scrolls. The
// screen has layout classes only: each look comes from a component of the package.
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { AppShell } from '@monorithm/react/components/app-shell'
import { Avatar } from '@monorithm/react/components/avatar'
import { Badge } from '@monorithm/react/components/badge'
import { BottomSheet } from '@monorithm/react/components/bottom-sheet'
import { Button } from '@monorithm/react/components/button'
import { EmptyState } from '@monorithm/react/components/empty-state'
import { FeedAction, FeedVideo, VideoFeed } from '@monorithm/react/components/feed-video'
import { IconButton } from '@monorithm/react/components/icon-button'
import { IdentityLine } from '@monorithm/react/components/identity-line'
import { List, ListRow } from '@monorithm/react/components/list-row'
import { Heading, Text } from '@monorithm/react/components/text'
import { TextField } from '@monorithm/react/components/text-field'
import { ToastProvider, useToast } from '@monorithm/react/components/toast'
import { IconBag, IconBox, IconComment, IconExplore, IconHome, IconMore, IconPlus, IconSave, IconSaveFilled, IconSend, IconShare, IconUser } from '@monorithm/react/icons'
import { picture } from '../media/samples'
import { useClip } from '../media/video'

export const title = 'Phone: comments of a video'
export const group = 'Screens'

const SHOP = 'Sample shop'

interface Comment {
  id: string
  name: string
  time: string
  text: string
  likes: number
}
const comment = (id: string, name: string, time: string, likes: number, text: string): Comment => ({ id, name, time, likes, text })

const sample = [
  comment('1', 'Alex Kim', '2 h', 24, 'I like this blue very much. Is the bag also available in a large size?'),
  comment('2', SHOP, '2 h', 31, 'Yes. The large size will be in the shop on Friday.'),
  comment('3', 'Sam Rivera', '1 h', 18, 'I bought one last month. The quality is very good.'),
  comment('4', 'Robin Berg', '1 h', 6, 'How long does the delivery take?'),
  comment('5', SHOP, '58 min', 12, 'One to two days. You can also get it at the shop on the same day.'),
  comment('6', 'Mika Sato', '45 min', 3, 'Can I pay at the shop?'),
  comment('7', 'Jo Martin', '40 min', 9, 'This is the bag from the video of last week.'),
  comment('8', 'Noor Haddad', '32 min', 2, 'Do you also make a small bag for children?'),
  comment('9', 'Lee Costa', '28 min', 5, 'The handle looks very strong.'),
  comment('10', 'Kai Ito', '20 min', 7, 'I saved it for the birthday of my sister.'),
  comment('11', 'Ari Cohen', '14 min', 4, 'Please show the inside of the bag in the next video.'),
  comment('12', 'Alex Kim', '9 min', 11, 'I ordered the large one. Thank you for the quick answer.'),
  comment('13', 'Dana Novak', '5 min', 1, 'Is the price of the green bag the same?'),
  comment('14', 'Sam Rivera', '1 min', 2, 'I ordered two.'),
]
/** The number of comments of one page of the list. */
const PAGE = 8

const euro = new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR' })
const whole = new Intl.NumberFormat('en')
const short = new Intl.NumberFormat('en', { notation: 'compact' })

const destinations = [
  { value: 'home', label: 'Discover', icon: <IconHome />, href: '#home' },
  { value: 'explore', label: 'Explore', icon: <IconExplore />, href: '#explore' },
  { value: 'create', label: 'Create', icon: <IconPlus />, href: '#create' },
  { value: 'orders', label: 'Orders', icon: <IconBox />, href: '#orders' },
  { value: 'me', label: 'My page', icon: <IconUser />, href: '#me' },
]

export default function PhoneCommentsScreen() {
  const [page, setPage] = useState('home')
  const bags = useClip({ seconds: 8, width: 270, height: 480, hue: 210 })
  const light = useClip({ seconds: 6, width: 270, height: 480, hue: 30 })
  return (
    <ToastProvider>
      <AppShell
        label="Main"
        groups={[{ destinations }]}
        primary="create"
        current={page}
        // The sample has no pages behind its links.
        onSelect={(next, event) => {
          event.preventDefault()
          setPage(next)
        }}
        width="full"
      >
        {page === 'home' ? (
          <div className="h-[calc(100dvh-var(--mono-size-tab-bar)-env(safe-area-inset-bottom))] mono-tablet:h-dvh">
            <h1 className="sr-only">Discover</h1>
            <VideoFeed label="For you">
              <Post src={bags} poster={picture(210, 540, 960)} text="New bags are available." product="Cotton bag" price={24} saves={1204} first={sample} defaultOpen />
              <Post src={light} poster={picture(30, 540, 960)} text="The workshop at six in the morning." product="Wool bag" price={39} saves={87} first={[]} />
            </VideoFeed>
          </div>
        ) : (
          <div className="flex flex-col gap-4 px-4 pt-[calc(16px+env(safe-area-inset-top))] pb-6">
            <Heading level={1}>{destinations.find((d) => d.value === page)?.label}</Heading>
            <EmptyState title="Nothing here" text="This sample has one page: Discover." action={{ label: 'Go to Discover', onClick: () => setPage('home') }} />
          </div>
        )}
      </AppShell>
    </ToastProvider>
  )
}

interface PostProps {
  src?: string
  poster: string
  text: string
  product: string
  price: number
  saves: number
  /** The comments at the start. */
  first: readonly Comment[]
  /** The sheet with the comments is open at the start. */
  defaultOpen?: boolean
}

function Post({ src, poster, text, product, price, saves, first, defaultOpen }: PostProps) {
  const toast = useToast()
  const [saved, setSaved] = useState(false)
  const count = saves + (saved ? 1 : 0)
  return (
    <FeedVideo
      src={src}
      title={`${text} By ${SHOP}`}
      poster={poster}
      heading="For you"
      actions={
        <>
          <FeedAction
            label={`Save, ${whole.format(count)} saves`}
            icon={saved ? <IconSaveFilled /> : <IconSave />}
            count={short.format(count)}
            pressed={saved}
            onClick={() => setSaved(!saved)}
          />
          <Comments first={first} defaultOpen={defaultOpen} />
          <FeedAction label="Share" icon={<IconShare />} onClick={() => toast.add({ tone: 'success', title: 'Link copied' })} />
          <More />
        </>
      }
    >
      <IdentityLine name={SHOP} kind="organization" />
      <span>{text}</span>
      <Button size="sm" startIcon={<IconBag />} onClick={() => toast.add({ tone: 'success', title: `${product} added to the cart` })}>
        {product} {'\u00b7'} {euro.format(price)}
      </Button>
    </FeedVideo>
  )
}

/** The other actions of a post. */
function More() {
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const finish = (result: string) => {
    setOpen(false)
    toast.add({ tone: 'success', title: result })
  }
  return (
    <BottomSheet title="More actions" open={open} onOpenChange={setOpen} trigger={<FeedAction label="More actions" icon={<IconMore />} />}>
      <List label="More actions" className="-mx-4 pb-[env(safe-area-inset-bottom)]">
        <ListRow title="Follow the shop" onClick={() => finish(`You follow ${SHOP}`)} />
        <ListRow title="Hide this video" onClick={() => finish('Video hidden')} />
      </List>
    </BottomSheet>
  )
}

/** The action Comments, and the sheet that it opens. */
function Comments({ first, defaultOpen }: Pick<PostProps, 'first' | 'defaultOpen'>) {
  const [added, setAdded] = useState<readonly Comment[]>([])
  const [liked, setLiked] = useState<readonly string[]>([])
  const [shown, setShown] = useState(PAGE)
  const [draft, setDraft] = useState('')
  const [status, setStatus] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)
  /** The place of the comment that gets the focus after the next render: the first one of a new page. */
  const next = useRef<number>(undefined)

  const count = first.length + added.length
  const comments = [...added, ...first.slice(0, shown)]

  // The button "Show more comments" goes away with the last page. The focus goes to the first new comment.
  useEffect(() => {
    if (next.current !== undefined) list.current?.children[next.current]?.querySelector('button')?.focus()
    next.current = undefined
  }, [shown])
  // A new comment is at the top of the list.
  useEffect(() => {
    if (added.length) list.current?.scrollIntoView({ block: 'start' })
  }, [added])

  const reply = (name: string) => {
    const mention = `@${name} `
    setDraft((text) => (text.startsWith(mention) ? text : mention + text))
    input.current?.focus()
  }
  const send = (event: FormEvent) => {
    event.preventDefault()
    const text = draft.trim()
    if (!text) return
    setAdded([comment(`new-${added.length + 1}`, 'You', 'Now', 0, text), ...added])
    setDraft('')
    setStatus(`Comment added. ${count + 1} comments.`)
  }
  return (
    <BottomSheet
      title="Comments"
      count={whole.format(count)}
      closeLabel="Close the comments"
      defaultOpen={defaultOpen}
      trigger={<FeedAction label={`Comments, ${whole.format(count)}`} icon={<IconComment />} count={short.format(count)} />}
      footer={
        <form className="flex items-end gap-2" onSubmit={send}>
          <TextField ref={input} type="message" label="Add a comment" value={draft} onValueChange={setDraft} className="min-w-0 flex-1" />
          <IconButton type="submit" variant="secondary" label="Send the comment" icon={<IconSend />} disabled={!draft.trim()} />
        </form>
      }
    >
      <p role="status" className="sr-only">
        {status}
      </p>
      {comments.length ? (
        <ul ref={list} role="list" className="flex flex-col pb-2">
          {comments.map((c) => (
            <CommentRow
              key={c.id}
              comment={c}
              liked={liked.includes(c.id)}
              onLike={() => setLiked(liked.includes(c.id) ? liked.filter((id) => id !== c.id) : [...liked, c.id])}
              onReply={() => reply(c.name)}
            />
          ))}
        </ul>
      ) : (
        <EmptyState title="No comments" text="Write the first comment." icon={<IconComment />} />
      )}
      {shown < first.length ? (
        <Button
          block
          className="mb-4"
          onClick={() => {
            next.current = comments.length
            setShown(shown + PAGE)
          }}
        >
          Show more comments
        </Button>
      ) : null}
    </BottomSheet>
  )
}

interface CommentRowProps {
  comment: Comment
  liked: boolean
  onLike: () => void
  onReply: () => void
}

function CommentRow({ comment: { name, time, text, likes }, liked, onLike, onReply }: CommentRowProps) {
  const seller = name === SHOP
  const count = likes + (liked ? 1 : 0)
  return (
    <li className="flex gap-3 pt-3.5 pb-1">
      <Avatar decorative name={name} kind={seller ? 'organization' : 'person'} />
      <div className="flex min-w-0 flex-1 flex-col items-start">
        <div className="flex max-w-full flex-wrap items-center gap-x-1.5">
          <Text variant="small" strong lines={1} dir="auto">
            {name}
          </Text>
          {seller ? <Badge tone="info">Seller</Badge> : null}
          <Text variant="small" color="muted" dir="auto" className="shrink-0">
            {time}
          </Text>
        </div>
        {/* A person writes a comment in a language of their choice. Thus the text has its own direction. */}
        <Text dir="auto" className="self-stretch">
          {text}
        </Text>
        <Button variant="ghost" size="sm" aria-label={`Reply to ${name}`} onClick={onReply} className="-ms-3">
          Reply
        </Button>
      </div>
      <Button variant="ghost" aria-label={`Like the comment of ${name}, ${count} likes`} aria-pressed={liked} onClick={onLike} className="shrink-0">
        <span className="flex flex-col items-center">
          {liked ? <IconSaveFilled className="size-5" /> : <IconSave className="size-5" />}
          <Text inline variant="caption" color="muted" numeric>
            {count}
          </Text>
        </span>
      </Button>
    </li>
  )
}
