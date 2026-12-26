// The motion of a change of the page (contract: ir/contracts/app-shell.json, app-shell/page-motion). The app marks the change with a type
// of the view transition: changePage does this, and a router or React can do it too. The browser then shows a picture of the old page and
// a picture of the new page. These pictures are parts of the root element, thus the rules are global. Each rule needs the type, thus the
// other view transitions of the app stay as they are (app-shell/page-motion-own).
import { type RefObject, useLayoutEffect } from 'react'
import { flushSync } from 'react-dom'
import { HEADERS, TAB_BAR } from './app-shell.hooks'

const PAGE_CHANGE = 'mono-page'
const CHANGING = `:root:active-view-transition-type(${PAGE_CHANGE})`
/** The head of a page has the same data-mono, and it has a data-part. */
const SHELL = '[data-mono="app-shell"]:not([data-part])'
const CONTENT = `${SHELL} main[data-part="content"]`

/**
 * An overlay that is open or that closes: a popup in a portal, a dialog or a popover of the browser, and a modal dialog of a different library.
 * While a popup closes, only data-closed is on each part of it, and an element that stays in the document after that is hidden. A modal dialog
 * tells that it is modal, or it hides the shell from assistive technology. A tooltip is not an overlay.
 */
const OVERLAY = [
  '[data-base-ui-portal]:not([data-mono="tooltip"])>:is([data-open],[data-closed]):not([hidden])',
  ':modal',
  ':popover-open:not([data-mono="tooltip"])',
  '[aria-modal="true"]:not([hidden],[hidden] *,[aria-hidden="true"],[aria-hidden="true"] *)',
  `${SHELL}:is([inert],[inert] *,[aria-hidden="true"],[aria-hidden="true"] *)`,
].join()

/** The picture of the old page or of the new page. */
const picture = (state: 'old' | 'new', of = '.mono-app-shell-page') => `::view-transition-${state}(${of})`
/** A photo that is only on one of the two pages (image-frame/shared-element). It has a picture of its own, and it goes with its page. */
const photo = (state: 'old' | 'new', of = '.mono-shared') => `${CHANGING}${picture(state, of)}:only-child`
/** The rule of reduced motion for a new picture: no move. */
const still = (...of: string[]) => `${of.join()}{animation-name:mono-app-shell-show;animation-duration:var(--mono-duration-fast)}`
const COVERED = `${CHANGING}:has(${OVERLAY})`

/**
 * The rules of the motion. They are always in the document (AppShell), thus they must not make the other changes of a large page slower. The
 * browser finds the element of each rule from its last part, and the one :has() of the root element is also in the rules of the scroll.
 */
export const PAGE_MOTION = [
  // The names are there only during the change, thus the content is not a stacking context at other times. The content of the shell has a
  // picture. On a page with no shell, for example a sign-in page, the root element has it. The bars have no picture, thus a press on them
  // operates (page-motion-input).
  `${CHANGING}:has(${SHELL}),${CHANGING} ${SHELL}{view-transition-name:none!important}`,
  `${CHANGING}:not(:has(${SHELL})),${CHANGING} ${CONTENT}{view-transition-name:mono-app-shell-page!important;view-transition-class:mono-app-shell-page var(--app-shell-still,)!important}`,
  // A toast stays above the pictures. The queue shows three toasts, and one more can go away.
  ...[1, 2, 3, 4].map((n) => `${CHANGING} [data-mono="toast"][data-part="container"]:nth-child(${n}){view-transition-name:mono-app-shell-toast-${n}}`),
  // The pictures are also above the bars, thus they end at the edges of the bars. When only a part of the page changes, React gives this box
  // no size. The size here is stronger: without it, the box cuts each picture.
  `${CHANGING}::view-transition{pointer-events:none;width:100%!important;height:100%!important}`,
  `${CHANGING}:has(${SHELL})::view-transition{clip-path:inset(var(--app-shell-header,0px) 0 var(--app-shell-tab-bar,0px))}`,
  // Each page has its own scroll position, thus the old page and the new page can have a different place. The group stays at the place of the
  // old page until the old page is out. Then it goes to the place of the new page in one step. The other pictures of the app are above it.
  '::view-transition-group(.mono-app-shell-page){z-index:-1;animation-duration:var(--mono-duration-page-out);animation-timing-function:steps(1,end)}',
  // app-shell/page-motion: the old page goes out, then the new page comes in.
  `${picture('old')},${photo('old')}{animation:var(--mono-duration-page-out) var(--mono-easing-in) both mono-app-shell-hide}`,
  `${picture('new')},${photo('new')}{animation:var(--mono-duration-page-in) var(--mono-easing-out) var(--mono-duration-page-out) both mono-app-shell-enter}`,
  '@keyframes mono-app-shell-hide{to{opacity:0}}',
  '@keyframes mono-app-shell-show{from{opacity:0}}',
  '@keyframes mono-app-shell-enter{from{opacity:0;transform:translateY(var(--mono-space-2))}}',
  // app-shell/page-motion-reduced: no move.
  `@media (prefers-reduced-motion:reduce){${still(picture('new'), photo('new'))}}`,
  `${CHANGING}[data-motion="reduced"],${CHANGING} [data-motion="reduced"]{--app-shell-still:mono-app-shell-still}`,
  still(picture('new', '.mono-app-shell-still'), photo('new', '.mono-shared-still')),
  // An overlay is open on one of the two pages, thus only the other page has a picture. The new page shows immediately.
  `${picture('old')}:only-child{animation:none;opacity:0}${picture('new')}:only-child{animation:none}`,
].join('')

/** The rules that examine many elements of the page. They are in the document only during a marked change (motionOf). */
const COVER = [
  // An element around the shell or a part of a bar has no picture: with one, the bars go away during the motion. A picture is above each
  // overlay, thus the content has none while an overlay shows.
  `${CHANGING} :is(:has(${CONTENT}),${SHELL} :not(${CONTENT},${CONTENT} *)),${COVERED} ${CONTENT}{view-transition-name:none!important}`,
  // app-shell/page-motion-cover: an overlay that opens during the motion ends it. With no animation, the browser removes the pictures.
  `${COVERED}::view-transition-group(*),${COVERED}${picture('old', '*')},${COVERED}${picture('new', '*')}{animation:none!important}`,
  `${COVERED}${picture('old', '*')}{opacity:0!important}`,
].join('')

const crossFade = 'animation:var(--mono-duration-fast) var(--mono-easing-standard) both'
/**
 * tab-bar/motion: a different destination of the tab bar comes with a cross-fade. The two pages show at the same time, each one at its
 * place. Thus the new page has a name of its own. These rules can also come before the picture of the old page (two changes at the same
 * time), or during the motion (the content comes late). The two pictures then have the same name, and the cross-fade is correct too.
 */
const CROSS_FADE = [
  `${CHANGING} ${CONTENT}{view-transition-name:mono-app-shell-page-1!important}`,
  `${CHANGING}${picture('old')},${photo('old')}{${crossFade} mono-app-shell-hide;opacity:1}`,
  `${CHANGING}${picture('new')},${photo('new')}{${crossFade} mono-app-shell-show}`,
].join('')

/** False when the browser does not know the types of a view transition, or in a test with no CSS. Then no rule of the motion operates. */
const knowsTypes = (page: Document) => 'startViewTransition' in page && typeof CSS !== 'undefined' && !!CSS.supports?.(`selector(${CHANGING})`)

interface Motion {
  change: ViewTransition
  rules: CSSStyleSheet
}
/** The marked change of a document that runs now. */
const running = new WeakMap<Document, Motion>()

/**
 * The marked change that runs now. All the rules are in the document until its end. A router can start the change: the pictures of the old
 * page are then there before the rules of COVER. Some browsers know the types and do not tell which change runs. They have only the
 * changes of changePage here (`started`), and the other changes have the motion of PAGE_MOTION.
 */
function motionOf(page: Document, started?: ViewTransition): Motion | undefined {
  const last = running.get(page)
  const change = started ?? page.activeViewTransition ?? last?.change
  if (!change?.types?.has(PAGE_CHANGE)) return
  if (last?.change === change) return last
  // A style sheet of this type belongs to one window, and the shell can be in a frame.
  const rules = new (page.defaultView ?? window).CSSStyleSheet()
  // The first change of an app can come before its first shell, thus the rules of PAGE_MOTION are here too.
  rules.replaceSync(PAGE_MOTION + COVER)
  const motion = { change, rules }
  const without = (old?: CSSStyleSheet) => page.adoptedStyleSheets.filter((sheet) => sheet !== old)
  page.adoptedStyleSheets = [...without(last?.rules), rules]
  running.set(page, motion)
  const end = () => {
    // The app can keep a copy of the list of the style sheets, and give it back later.
    rules.replaceSync('')
    // The next change can start before this one ends. Then its rules are already in the place of these.
    if (running.get(page) !== motion) return
    running.delete(page)
    page.adoptedStyleSheets = without(rules)
  }
  change.finished.then(end, end)
  return motion
}

/**
 * Changes the page of the app with the motion of the AppShell: the old content goes out, then the new content comes in
 * (app-shell/page-motion). The function makes the change, for example `changePage(() => setPage(value))`. The change must be complete when
 * the function returns, thus load the data first: the motion does not wait for a promise. A scroll to the top of the new page also belongs
 * in the function, because it runs after changePage returns.
 *
 * In a browser that does not have the motion, the page changes immediately. A router that has types for its view transitions can make the
 * change itself, with the type `mono-page`. `page` is the document of the shell, if it is not the document of the script.
 */
export function changePage(change: () => void, page: Document = document): void {
  if (!knowsTypes(page)) return change()
  const motion = page.startViewTransition({ types: [PAGE_CHANGE], update: () => void flushSync(change) })
  motionOf(page, motion)
  // The browser refuses the motion, for example in a window that does not show, or when the next change starts. The page changes.
  motion.ready.catch(() => {})
  // An error of the change. Safari does not show it without this.
  motion.updateCallbackDone.catch(reportError)
}

const partOf = (animation: Animation) => (animation.effect as KeyframeEffect | null)?.pseudoElement ?? ''
const movesOf = (page: Document) => page.getAnimations().filter((move) => partOf(move).startsWith('::view-transition'))

/** app-shell/page-motion-input: the browser gives no press to a page with a picture. Thus each press and each key ends the motion. */
function endMotion(page: Document) {
  if (!page.documentElement.matches(CHANGING)) return
  // An animation with no end cannot finish.
  for (const move of movesOf(page)) if (move.effect?.getComputedTiming().endTime !== Infinity) move.finish()
}

/**
 * The edges of the bars in the box of the pictures. Without this, the heights of the bars give them (useBarHeights). The edges are different
 * below a part of the app that is above the shell, and in Chrome on Android: its pictures start behind its address bar.
 */
function edgesOf(content: HTMLElement): string {
  const page = content.ownerDocument
  const shell = content.closest(SHELL)
  const styleOf = (part?: string) => getComputedStyle(part ? page.documentElement : content, part)
  const group = `::view-transition-group(${styleOf().viewTransitionName})`
  // At the start of the motion, the group is at the place of the old page. The last keyframe has the place of the new page.
  const move = movesOf(page).find((other) => partOf(other) === group)?.effect as KeyframeEffect | undefined
  const place = String(move?.getKeyframes().at(-1)?.transform ?? styleOf(group).transform)
  if (!shell || !place.startsWith('matrix')) return ''
  const start = new DOMMatrix(place).f - content.getBoundingClientRect().top
  const bar = (part: string) => [...shell.querySelectorAll(`:scope>${part}`)].map((element) => element.getBoundingClientRect()).find((box) => box.height > 0)
  const header = bar(HEADERS)
  const tabBar = bar(TAB_BAR)
  return `${header ? start + header.bottom : 0}px 0 ${tabBar ? Number.parseFloat(styleOf('::view-transition').height) - start - tabBar.top : 0}px`
}

/** The current destination of a document. An app can have a shell in each page: the next shell reads the destination of the last one. */
const currents = new WeakMap<Document, string>()

/** app-shell/page-motion: the parts of the motion that CSS cannot do. */
export function usePageMotion(ref: RefObject<HTMLElement | null>, current: string, tabBar: boolean): void {
  useLayoutEffect(() => {
    const page = ref.current?.ownerDocument
    if (!page || !knowsTypes(page)) return
    const end = new AbortController()
    for (const type of ['pointerdown', 'keydown']) page.addEventListener(type, () => endMotion(page), { capture: true, signal: end.signal })
    // A router can change the page with no render of the shell: it adds a content or a dialog, or it shows a content that it keeps. The rules
    // are then there before the picture of the new page.
    const changes = new MutationObserver(() => void motionOf(page))
    changes.observe(page, { attributes: true, childList: true, characterData: true, subtree: true })
    // A router can also mark a change that changes nothing, for example at the new entry of a bottom sheet in the history. The rules then
    // come at the first animation of the motion. A popover also opens with no change of the document.
    for (const type of ['animationstart', 'beforetoggle']) page.addEventListener(type, () => void motionOf(page), { capture: true, signal: end.signal })
    // The next page can have no shell. A press also ends the motion to it.
    const stop = () => end.abort()
    return () => {
      changes.disconnect()
      Promise.resolve(motionOf(page)?.change.finished).then(stop, stop)
    }
  }, [ref])
  // After each render of the shell. In a change of the page, the browser makes the picture of the new page after this.
  useLayoutEffect(() => {
    const content = ref.current
    if (!content) return
    const page = content.ownerDocument
    const { style } = page.documentElement
    const old = currents.get(page)
    currents.set(page, current)
    const motion = motionOf(page)
    if (!motion) return
    const { change, rules } = motion
    // tab-bar/motion: the old page also has a tab bar when its height is still there (useBarHeights).
    if (tabBar && old !== undefined && old !== current && style.getPropertyValue('--app-shell-tab-bar')) rules.replaceSync(PAGE_MOTION + COVER + CROSS_FADE)
    const cut = () => rules.insertRule(`${CHANGING}::view-transition{clip-path:inset(${edgesOf(content)})!important}`, rules.cssRules.length)
    change.ready.then(cut, () => {})
  })
}
