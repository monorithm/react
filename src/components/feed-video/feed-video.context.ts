// The place of a post in its feed. A post with no feed has none.
import { createContext } from 'react'

export interface PostPlace {
  /** From 1. */
  position: number
  count: number
  /** True for the post in view and for the post on each side of it. Only these posts load (feed-video/feed). */
  near: boolean
  /** Tells the feed that the post at this position is in view. */
  enter: (position: number) => void
}

export const PostContext = createContext<PostPlace | null>(null)
