// Finds the controls that show only an icon and have no tip (contract: tooltip, the clause icon-only). A user of a pointer or
// of a keyboard then sees no name. A control with a tip has the attribute data-mono-tip, also before its tip shows. A Tooltip
// around a group, for example around a chip and its button, is the tip of the controls in it.

/** The controls that a person presses. A field and a select show their label on the screen. */
const CONTROLS = 'button, a[href], [role="button"], [role="link"], [role="radio"], [role="switch"], [role="tab"]'
/** The user does not see the text of these elements. */
const HIDDEN = '.sr-only, [hidden], [data-part="reason"]'

/** The controls that need no tip, each one with its cause. */
const FREE = [
  // A field: its label is on the screen.
  '[role="combobox"]',
  // A large surface on a video or a photo. The keyboard and assistive technology use the button in the bar.
  '[aria-hidden="true"]',
  // A mark of a chart: the chart shows the name and the value of the mark in its own tip.
  '[data-mono="chart"] *',
].join(', ')

/** The text of an element that the user can see. */
function visibleText(element: Element): string {
  const walk = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  let text = ''
  for (let node = walk.nextNode(); node; node = walk.nextNode()) if (!node.parentElement?.closest(HIDDEN)) text += node.textContent
  return text.trim()
}

/** The controls with only an icon that have no tip, for example "alert/close: Dismiss". */
export function iconsWithNoTip(root: ParentNode): string[] {
  const found = new Set<string>()
  for (const control of root.querySelectorAll(CONTROLS)) {
    if (!control.querySelector('svg') || control.matches(FREE) || visibleText(control) || control.closest('[data-mono-tip]')) continue
    const name = control.getAttribute('aria-label')
    // The label is on the screen, next to the control: the two are the only content of their parent.
    if (name && control.parentElement && visibleText(control.parentElement) === name) continue
    const place = control.closest('[data-mono]')?.getAttribute('data-mono') ?? 'no component'
    found.add(`${place}/${control.getAttribute('data-part') ?? control.localName}: ${name ?? 'no name'}`)
  }
  return [...found]
}
