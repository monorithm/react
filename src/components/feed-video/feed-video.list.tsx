// The list of the posts (feed-video/feed): one post at a time, with the snap of the browser. The up and down arrow keys go
// to the previous post and to the next post.
import { Children, type KeyboardEvent, type ReactNode, type Ref, useCallback, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { prefersReducedMotion } from '@monorithm/react/lib/reduced-motion'
import { PostContext, type PostPlace } from './feed-video.context'
import { feed } from './feed-video.variants'

export interface VideoFeedProps {
  /** The name of the feed for assistive technology. */
  label: string
  /** The posts. Each one is a FeedVideo. */
  children: ReactNode
  /**
   * Called when the position of the post in view changes, with the new position from 0. The app can then close the comments
   * of the last post, or load more posts near the end. The first post does not call it when the feed opens. When the app adds
   * or removes posts before the post in view, the position changes too, but the post is the same: compare the ids of your
   * posts. When a post takes the place of the post in view, the position does not change, and there is no call.
   */
  onIndexChange?: (index: number) => void
  id?: string
  /** The feed fills the height of its parent. Give the parent the height of the screen. */
  className?: string
  'aria-describedby'?: string
  /**
   * The feed. Give it the focus when the page opens, and the arrow keys operate immediately. The data attributes also go
   * to it.
   */
  ref?: Ref<HTMLDivElement>
}

/** The time in which a second key counts from the goal of the first one, in ms: the browser still scrolls. */
const SCROLL = 600

/** A text field, a slider, and a long text that scrolls use the arrow keys. */
const usesArrows = (target: EventTarget) =>
  target instanceof Element && (target.closest('input,textarea,select,[contenteditable],[role=slider],[role=menu],[role=listbox]') !== null || target.hasAttribute('data-long'))

/** The context of one post. It changes only when a value changes, thus a new post in view renders only its neighbors. */
function Place({ position, count, near, enter, children }: PostPlace & { children: ReactNode }) {
  const place = useMemo(() => ({ position, count, near, enter }), [position, count, near, enter])
  return <PostContext value={place}>{children}</PostContext>
}

export function VideoFeed({ label, children, onIndexChange, id, className, 'aria-describedby': description, ref, ...data }: VideoFeedProps) {
  const root = useRef<HTMLDivElement>(null)
  useImperativeHandle(ref, () => root.current as HTMLDivElement, [])
  const goal = useRef({ index: 0, until: 0 })
  /** The position of the post in view, from 1. */
  const [current, setCurrent] = useState(1)
  const told = useRef(1)
  const latest = useRef(onIndexChange)
  useLayoutEffect(() => {
    latest.current = onIndexChange
  })
  /** A post comes into view. A post that comes back into view, for example after a different browser tab, is not a new one. */
  const enter = useCallback((position: number) => {
    if (position === told.current) return
    told.current = position
    setCurrent(position)
    latest.current?.(position - 1)
  }, [])

  /** Goes to the post before or after the post at the center. */
  const go = (list: HTMLElement, step: number) => {
    const posts = [...list.querySelectorAll<HTMLElement>(':scope > [data-mono=feed-video]')]
    const box = list.getBoundingClientRect()
    /** The travel from the center of the feed to the center of a post. */
    const travel = (post: HTMLElement) => {
      const { top, height } = post.getBoundingClientRect()
      return top + height / 2 - box.top - box.height / 2
    }
    const nearest = posts.reduce((found, post, i) => (Math.abs(travel(post)) < Math.abs(travel(posts[found] ?? post)) ? i : found), 0)
    const from = performance.now() < goal.current.until ? goal.current.index : nearest
    const next = posts[from + step]
    if (!next) return
    goal.current = { index: from + step, until: performance.now() + SCROLL }
    // The focus goes with the post, thus Space operates the video in view, or tries again after a failure.
    if (document.activeElement !== list) next.querySelector<HTMLElement>('[data-part=surface],[data-part=failure] button')?.focus({ preventScroll: true })
    // feed-video/motion
    list.scrollTo({ top: list.scrollTop + travel(next), behavior: prefersReducedMotion(list) ? 'instant' : 'smooth' })
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key]
    if (!step || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    // A control of a post used the key, for example a radio group.
    if (event.defaultPrevented) return
    // A menu of a post is in a portal, and React gives its keys to the feed too.
    if (!(event.target instanceof Node) || !event.currentTarget.contains(event.target) || usesArrows(event.target)) return
    event.preventDefault()
    if (!event.repeat) go(event.currentTarget, step)
  }

  const posts = Children.toArray(children)
  return (
    <div
      {...data}
      ref={root}
      id={id}
      role="feed"
      aria-label={label}
      aria-describedby={description}
      tabIndex={0}
      data-part="feed"
      onKeyDown={onKeyDown}
      className={cx(feed, className)}
    >
      {posts.map((post, i) => (
        <Place key={(post as { key?: string }).key ?? i} position={i + 1} count={posts.length} near={Math.abs(i + 1 - current) <= 1} enter={enter}>
          {post}
        </Place>
      ))}
    </div>
  )
}
