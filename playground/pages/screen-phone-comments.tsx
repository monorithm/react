// The comments of a video in a bottom sheet, on top of the feed. The sheet opens at Half, and the video stays in view. A
// drag, the wheel, a key of the handle, or the focus of the comment input moves it to Full, and the list then scrolls. From
// 768 px, the sheet is next to the feed, and the feed continues to operate. The screen has layout classes only: each look
// comes from a component of the package.
import { Activity, useEffect, useRef, useState } from 'react'
import { AppShell } from '@monorithm/react/components/app-shell'
import { Avatar } from '@monorithm/react/components/avatar'
import { Badge } from '@monorithm/react/components/badge'
import { BottomSheet } from '@monorithm/react/components/bottom-sheet'
import { Button } from '@monorithm/react/components/button'
import { Composer } from '@monorithm/react/components/composer'
import { EmptyState } from '@monorithm/react/components/empty-state'
import { FeedAction, FeedVideo, VideoFeed } from '@monorithm/react/components/feed-video'
import { IdentityLine } from '@monorithm/react/components/identity-line'
import { List, ListRow } from '@monorithm/react/components/list-row'
import { Heading, Text } from '@monorithm/react/components/text'
import { ToastProvider, useToast } from '@monorithm/react/components/toast'
import { IconBag, IconBox, IconComment, IconExplore, IconHome, IconMore, IconPlus, IconSave, IconSaveFilled, IconShare, IconUser } from '@monorithm/react/icons'
import { formatRecentTime } from '@monorithm/react/lib/recent-time'
import { copyLink } from '../copy-link'
import { picture } from '../media/samples'
import { useClip } from '../media/video'

export const title = 'Phone: comments of a video'
export const group = 'Screens'

const SHOP = 'Sample shop'
/** The name of the user in the list. */
const ME = 'You'

interface Comment {
  id: string
  name: string
  /** In milliseconds. */
  time: number
  text: string
  likes: number
}
const MINUTE = 60_000
/** The sample comments are new each time that the page opens. */
const start = Date.now()
const comment = (id: string, name: string, minutes: number, likes: number, text: string): Comment => ({ id, name, time: start - minutes * MINUTE, likes, text })

const sample = [
  comment('1', 'Alex Kim', 130, 24, 'I like this blue very much. Is the bag also available in a large size?'),
  comment('2', SHOP, 125, 31, 'Yes. The large size will be in the shop on Friday.'),
  comment('3', 'Sam Rivera', 90, 18, 'I bought one last month. The quality is very good.'),
  comment('4', 'Robin Berg', 65, 6, 'How long does the delivery take?'),
  comment('5', SHOP, 58, 12, 'One to two days. You can also get it at the shop on the same day.'),
  comment('6', 'Mika Sato', 45, 3, 'Can I pay at the shop?'),
  comment('7', 'Jo Martin', 40, 9, 'This is the bag from the video of last week.'),
  comment('8', 'Noor Haddad', 32, 2, 'Do you also make a small bag for children?'),
  comment('9', 'Lee Costa', 28, 5, 'The handle looks very strong.'),
  comment('10', 'Kai Ito', 20, 7, 'I saved it for the birthday of my sister.'),
  comment('11', 'Ari Cohen', 14, 4, 'Please show the inside of the bag in the next video.'),
  comment('12', 'Alex Kim', 9, 11, 'I ordered the large one. Thank you for the quick answer.'),
  comment('13', 'Dana Novak', 5, 1, 'Is the price of the green bag the same?'),
  comment('14', 'Sam Rivera', 1, 2, 'I ordered two.'),
]
/** The number of comments of one page of the list. */
const PAGE = 8

interface PostData {
  id: string
  text: string
  /** The product that the button puts in the cart. The text tells its name and its price. */
  product: string
  saves: number
  /** The comments at the start. */
  first: readonly Comment[]
  /** The length and the color of the sample video. */
  seconds: number
  hue: number
}
const euro = new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR' })
const posts: readonly PostData[] = [
  { id: 'bags', text: `Cotton bags for ${euro.format(24)}.`, product: 'Cotton bag', saves: 1204, first: sample, seconds: 8, hue: 210 },
  { id: 'workshop', text: `The workshop at six in the morning. The wool bag is ${euro.format(39)}.`, product: 'Wool bag', saves: 87, first: [], seconds: 6, hue: 30 },
]

const whole = new Intl.NumberFormat('en')
const short = new Intl.NumberFormat('en', { notation: 'compact' })
const amount = (count: number, word: string) => `${whole.format(count)} ${word}${count === 1 ? '' : 's'}`

const destinations = [
  { value: 'home', label: 'Discover', icon: <IconHome />, href: '#home' },
  { value: 'explore', label: 'Explore', icon: <IconExplore />, href: '#explore' },
  { value: 'create', label: 'Create', icon: <IconPlus />, href: '#create' },
  { value: 'orders', label: 'Orders', icon: <IconBox />, href: '#orders' },
  { value: 'me', label: 'My page', icon: <IconUser />, href: '#me' },
]

/** The state of one sheet, for the properties of a BottomSheet. */
interface SheetState {
  open: boolean
  onOpenChange: (open: boolean) => void
}
/** An action of the sheet "More actions". */
interface MoreAction {
  id: string
  /** The action that the press starts now. It changes with the state. */
  label: string
  /** The text of the toast after the action. */
  result: string
  run: () => void
}

export default function PhoneCommentsScreen() {
  const [page, setPage] = useState('home')
  const [follows, setFollows] = useState(false)
  const [alerts, setAlerts] = useState(false)
  // The feed continues to operate next to a side sheet. Thus the screen has one open sheet, and a new one replaces it.
  const [sheet, setSheet] = useState<string | null>('bags/comments')
  const feed = useRef<HTMLDivElement>(null)

  const stateOf = (id: string): SheetState => ({
    open: sheet === id,
    onOpenChange: (open) => setSheet((now) => (open ? id : now === id ? null : now)),
  })
  /** A different video came into view, thus the sheet of the video before it closes. The focus goes to the feed, and not back to that video. */
  const leave = () => {
    if (!sheet) return
    if (!feed.current?.contains(document.activeElement)) feed.current?.focus({ preventScroll: true })
    setSheet(null)
  }
  const more: readonly MoreAction[] = [
    {
      id: 'follow',
      label: follows ? 'Stop following the shop' : 'Follow the shop',
      result: follows ? `You do not follow ${SHOP} now` : `You follow ${SHOP}`,
      run: () => setFollows(!follows),
    },
    {
      id: 'alerts',
      label: alerts ? 'Stop the alerts for new videos' : 'Get an alert for each new video',
      result: alerts ? 'You get no alerts now' : 'You get an alert for each new video',
      run: () => setAlerts(!alerts),
    },
  ]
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
        {/* A different page hides the feed. The comments, the likes, the draft of the user, and an open side sheet stay. */}
        <Activity mode={page === 'home' ? 'visible' : 'hidden'}>
          <div className="h-[calc(100dvh-var(--mono-size-tab-bar)-env(safe-area-inset-bottom))] mono-tablet:h-dvh">
            <h1 className="sr-only">Discover</h1>
            <VideoFeed ref={feed} label="For you" onIndexChange={leave}>
              {posts.map((post) => (
                <Post key={post.id} post={post} comments={stateOf(`${post.id}/comments`)} more={stateOf(`${post.id}/more`)} actions={more} />
              ))}
            </VideoFeed>
          </div>
        </Activity>
        {page === 'home' ? null : (
          <div className="flex flex-col gap-4 px-4 pt-[calc(16px+env(safe-area-inset-top))] pb-6">
            <Heading level={1}>{destinations.find((d) => d.value === page)?.label}</Heading>
            <EmptyState title="Nothing here" text="This sample has one page: Discover." />
          </div>
        )}
      </AppShell>
    </ToastProvider>
  )
}

interface PostProps {
  post: PostData
  comments: SheetState
  more: SheetState
  actions: readonly MoreAction[]
}

function Post({ post: { text, product, saves, first, seconds, hue }, comments, more, actions }: PostProps) {
  const toast = useToast()
  const src = useClip({ seconds, width: 270, height: 480, hue })
  const [saved, setSaved] = useState(false)
  const count = saves + (saved ? 1 : 0)

  return (
    <FeedVideo
      src={src}
      title={`${text} By ${SHOP}`}
      poster={picture(hue, 540, 960)}
      heading="For you"
      actions={
        <>
          <FeedAction
            label={`Save, ${amount(count, 'save')}`}
            icon={<IconSave />}
            pressedIcon={<IconSaveFilled />}
            count={short.format(count)}
            pressed={saved}
            onClick={() => setSaved(!saved)}
          />
          <Comments first={first} {...comments} />
          <FeedAction label="Share" icon={<IconShare />} onClick={async () => toast.add(await copyLink())} />
          <More actions={actions} {...more} />
        </>
      }
    >
      <IdentityLine name={SHOP} kind="organization" />
      <span>{text}</span>
      <Button
        size="sm"
        startIcon={<IconBag />}
        aria-label={`Add to cart: ${product}`}
        onClick={() => toast.add({ tone: 'success', title: `${product} added to the cart` })}
      >
        Add to cart
      </Button>
    </FeedVideo>
  )
}

/** The other actions of a post. */
function More({ actions, open, onOpenChange }: SheetState & { actions: readonly MoreAction[] }) {
  const toast = useToast()
  return (
    <BottomSheet title="More actions" open={open} onOpenChange={onOpenChange} trigger={<FeedAction label="More actions" icon={<IconMore />} />}>
      <List label="More actions" className="-mx-4 pb-[env(safe-area-inset-bottom)]">
        {actions.map(({ id, label, result, run }) => (
          // The key is not the label: a new row in place of the pressed one loses the focus.
          <ListRow
            key={id}
            title={label}
            onClick={() => {
              run()
              onOpenChange(false)
              toast.add({ tone: 'success', title: result })
            }}
          />
        ))}
      </List>
    </BottomSheet>
  )
}

/** The action Comments, and the sheet that it opens. */
function Comments({ first, open, onOpenChange }: SheetState & { first: readonly Comment[] }) {
  const [added, setAdded] = useState<readonly Comment[]>([])
  const [liked, setLiked] = useState<readonly string[]>([])
  const [shown, setShown] = useState(PAGE)
  const [draft, setDraft] = useState('')
  const [status, setStatus] = useState('')
  const [now, setNow] = useState(start)
  const input = useRef<HTMLTextAreaElement>(null)
  const list = useRef<HTMLUListElement>(null)
  /** The place of the comment that gets the focus after the next render: the first one of a new page. */
  const next = useRef<number>(undefined)
  /** The name that the last Reply put at the start of the draft. */
  const mention = useRef('')

  const count = first.length + added.length
  const comments = [...added, ...first.slice(0, shown)]

  // The button "Show more comments" goes away with the last page. The focus goes to the first new comment.
  useEffect(() => {
    if (next.current !== undefined) list.current?.children[next.current]?.querySelector('button')?.focus()
    next.current = undefined
  }, [shown])
  // The times of the comments stay correct while the sheet is open.
  useEffect(() => {
    if (!open) return
    const read = () => setNow(Date.now())
    read()
    const timer = setInterval(read, MINUTE)
    return () => clearInterval(timer)
  }, [open])
  // A new comment is at the top of the list.
  useEffect(() => {
    if (added.length) list.current?.scrollIntoView({ block: 'start' })
  }, [added])

  const reply = (name: string) => {
    const text = mention.current && draft.startsWith(mention.current) ? draft.slice(mention.current.length) : draft
    mention.current = `@${name} `
    setDraft(mention.current + text)
    input.current?.focus()
  }
  const send = (text: string) => {
    setAdded([{ id: `new-${added.length + 1}`, name: ME, time: Date.now(), likes: 0, text }, ...added])
    setNow(Date.now())
    setStatus(`Comment added. ${amount(count + 1, 'comment')}.`)
  }
  return (
    <BottomSheet
      title="Comments"
      count={whole.format(count)}
      closeLabel="Close the comments"
      open={open}
      onOpenChange={(now) => {
        // The status is about the last time that the sheet was open.
        if (now) setStatus('')
        onOpenChange(now)
      }}
      trigger={<FeedAction label={`Comments, ${whole.format(count)}`} icon={<IconComment />} count={short.format(count)} />}
      footer={
        <Composer
          ref={input}
          label="Add a comment"
          value={draft}
          onValueChange={setDraft}
          onSend={send}
          // The status of the sheet tells more: also the number of comments.
          messages={{ send: 'Send the comment', empty: 'Write a comment first', sent: '' }}
        />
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
              time={formatRecentTime(c.time, { locale: 'en', now })}
              liked={liked.includes(c.id)}
              onLike={() => setLiked(liked.includes(c.id) ? liked.filter((id) => id !== c.id) : [...liked, c.id])}
              onReply={() => reply(c.name)}
            />
          ))}
        </ul>
      ) : (
        <EmptyState title="No comments" headingLevel={3} text="Write the first comment." icon={<IconComment />} />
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
  time: string
  liked: boolean
  onLike: () => void
  onReply: () => void
}

function CommentRow({ comment: { name, text, likes }, time, liked, onLike, onReply }: CommentRowProps) {
  const seller = name === SHOP
  const mine = name === ME
  const count = likes + (liked ? 1 : 0)
  return (
    <li className="flex gap-3 pt-3.5 pb-1">
      <Avatar decorative name={name} kind={seller ? 'organization' : 'person'} />
      <div className="flex min-w-0 flex-1 flex-col items-start">
        <div className="flex max-w-full flex-wrap items-center gap-x-1.5">
          <Text variant="small" strong dir="auto">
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
        {mine ? null : (
          <Button variant="ghost" size="sm" aria-label={`Reply to ${name}`} onClick={onReply} className="-ms-3">
            Reply
          </Button>
        )}
      </div>
      <Button
        variant="ghost"
        aria-label={`Like ${mine ? 'your comment' : `the comment of ${name}`}, ${amount(count, 'like')}`}
        aria-pressed={liked}
        onClick={onLike}
        className="shrink-0"
      >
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
