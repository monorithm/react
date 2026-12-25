// The content of the list (contract: ir/contracts/combobox.json): the suggestions before the user types, the local match,
// or a search on a server with its loading, its error, and a new try.
import { useCallback, useEffect, useEffectEvent, useMemo, useState } from 'react'
import { matchOptions } from './combobox.match'
import { type ComboboxGroup, type ComboboxOption, type ComboboxSearch, SEARCH_LOADING, SEARCH_WAIT } from './combobox.types'

export interface ComboboxContent {
  /** The groups on the screen. One group with no name for the results. */
  groups: readonly ComboboxGroup[]
  /** The options of the groups, in the sequence of the screen. */
  options: readonly ComboboxOption[]
  /** The content is the suggestions of the app: the names of the groups replace the number of results. */
  suggested: boolean
  /** The loading row shows (combobox/loading). */
  loading: boolean
  /** The search is not complete: the number of results is not known. */
  pending: boolean
  /** The options on the screen are not the results of the current query. Enter does not select one (combobox/loading). */
  stale: boolean
  /** The options did not load (combobox/list-error). */
  failed: boolean
  /** The server has the options, and the app gives no suggestions: the user must type first (combobox/empty-query). */
  start: boolean
  retry: () => void
}

interface ContentProps {
  options?: readonly ComboboxOption[]
  suggestions?: readonly ComboboxGroup[]
  search?: ComboboxSearch
  /** The text that the user typed. At rest it is empty. */
  query: string
  open: boolean
  /** The app loads the options, or could not load them. */
  loading?: boolean
  failed?: boolean
  onRetry?: () => void
}

const NONE: readonly ComboboxOption[] = []
type Phase = 'idle' | 'pending' | 'slow' | 'failed'

export function useComboboxContent(props: ContentProps): ComboboxContent {
  const { options = NONE, suggestions, search, open, onRetry } = props
  const query = props.query.trim()
  // The last results, with their query.
  const [answer, setAnswer] = useState<{ query: string; options: readonly ComboboxOption[] } | null>(null)
  const results = answer === null ? null : answer.options
  const [phase, setPhase] = useState<Phase>('idle')
  const [attempt, setAttempt] = useState(0)
  // An async function: an error before the promise of the app is also an error of the search (combobox/list-error).
  const run = useEffectEvent(async (text: string, signal: AbortSignal) => (search ? search(text, signal) : NONE))
  const remote = search !== undefined

  useEffect(() => {
    if (!remote) return undefined
    if (query === '') {
      setAnswer(null)
      setPhase('idle')
      return undefined
    }
    // A closed list starts no search. It keeps its content while it fades out: then the query is empty.
    if (!open) return undefined
    const stop = new AbortController()
    let slow: ReturnType<typeof setTimeout> | undefined
    // combobox/loading: the search starts after the last key. The last results stay until the new results come.
    setPhase((now) => (now === 'slow' ? now : 'pending'))
    const wait = setTimeout(() => {
      slow = setTimeout(() => setPhase('slow'), SEARCH_LOADING)
      run(query, stop.signal).then(
        (next) => {
          if (stop.signal.aborted) return
          clearTimeout(slow)
          setAnswer({ query, options: next })
          setPhase('idle')
        },
        () => {
          if (stop.signal.aborted) return
          clearTimeout(slow)
          setPhase('failed')
        },
      )
    }, SEARCH_WAIT)
    return () => {
      stop.abort()
      clearTimeout(wait)
      clearTimeout(slow)
    }
  }, [remote, open, query, attempt])

  const suggested = suggestions !== undefined && suggestions.length > 0 && (query === '' || (remote && results === null))
  const groups = useMemo<readonly ComboboxGroup[]>(() => {
    if (suggested) return suggestions
    return [{ options: remote ? (results ?? options) : matchOptions(options, query) }]
  }, [suggested, suggestions, remote, results, options, query])
  const flat = useMemo(() => groups.flatMap((group) => group.options), [groups])
  const failed = props.failed === true || phase === 'failed'
  const pending = !failed && (props.loading === true || phase !== 'idle')
  const retry = useCallback(() => {
    onRetry?.()
    setPhase('idle')
    setAttempt((n) => n + 1)
  }, [onRetry])

  return {
    groups: failed ? [] : groups,
    options: failed ? NONE : flat,
    suggested,
    loading: !failed && (props.loading === true || phase === 'slow'),
    pending,
    stale: remote && query !== '' && answer?.query !== query,
    failed,
    start: remote && query === '' && !failed && !pending && flat.length === 0,
    retry,
  }
}

/** A text that changes only after the user stops typing (combobox/count). */
export function useSettled(text: string): string {
  const [settled, setSettled] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), SEARCH_WAIT)
    return () => clearTimeout(timer)
  }, [text])
  return settled
}
