// The first listener of popstate on the page. Chrome calls the listeners of the window in the order of their registration, also the
// listeners of the capture phase. The sheets must get a popstate before the router of the app (bottom-sheet.history.ts), but the
// page with the first sheet can load after the router starts. Thus each component and each provider of the package loads this module.
// An app can also load it alone, before its router starts: this is the entry preroute (src/preroute.ts).
let first: ((event: PopStateEvent) => void) | undefined

/** Sets the function that gets each popstate before the listener of a router. */
export const setFirstPopstate = (listener: (event: PopStateEvent) => void): void => {
  first = listener
}

// In Safari and in Firefox, the capture phase is always first.
if (typeof window !== 'undefined') window.addEventListener('popstate', (event) => first?.(event), true)
