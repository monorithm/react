// Finds the elements that leave their scroll box, from the classes. An absolute element belongs to its nearest ancestor that
// is positioned. If a scroll box is not positioned, the element does not move with the content and the box does not cut it.
// Thus a count stays in its place while its link moves, and a text for assistive technology (sr-only) makes the page wider or
// higher. An app can put such a text in each box. Thus each scroll box of the package is positioned.

const POSITIONED = /^(relative|absolute|fixed|sticky)$/
const SCROLLS = /^overflow(-[xy])?-(auto|scroll)$/
const CUTS = /^(overflow(-[xy])?-(auto|scroll|hidden|clip)|truncate)$/
const FREE = /^(absolute|sr-only)$/
/** A class that styles the children of the element or a pseudo-element, for example "[&_pre]:overflow-x-auto", "*:relative", or "after:absolute". */
const OF_OTHERS = /^(\[&[_>]|\*)|(^|:)(before|after|placeholder|marker|selection|backdrop|file):|\[&::/

/** The class with no variant: "hover:[&:is(a:b)]:relative" gives "relative". */
function utility(name: string): string {
  let depth = 0
  let start = 0
  for (let i = 0; i < name.length; i++) {
    if ('[('.includes(name[i] as string)) depth++
    else if ('])'.includes(name[i] as string)) depth--
    else if (name[i] === ':' && depth === 0) start = i + 1
  }
  return name.slice(start)
}

const utilities = (classes: string): string[] => classes.split(/\s+/).filter((name) => name && !OF_OTHERS.test(name)).map(utility)
const has = (names: string[], pattern: RegExp): boolean => names.some((name) => pattern.test(name))

/** true: the classes make a scroll box that is not positioned. */
export function isLooseScrollBox(classes: string): boolean {
  const names = utilities(classes)
  return has(names, SCROLLS) && !has(names, POSITIONED)
}

const describe = (element: Element): string =>
  [element.closest('[data-mono]')?.getAttribute('data-mono') ?? 'no component', element.getAttribute('data-part') ?? element.tagName.toLowerCase()].join('/')

/** The scroll boxes that are not positioned, and the absolute elements that leave the box that cuts its content. */
export function looseElements(root: ParentNode): string[] {
  const found = new Set<string>()
  const classesOf = (element: Element) => utilities(element.getAttribute('class') ?? '')
  for (const element of root.querySelectorAll('[class]')) {
    const names = classesOf(element)
    if (has(names, SCROLLS) && !has(names, POSITIONED)) found.add(`${describe(element)} scrolls and is not positioned`)
    if (!has(names, FREE)) continue
    for (let box = element.parentElement; box; box = box.parentElement) {
      const around = classesOf(box)
      if (has(around, POSITIONED)) break
      if (!has(around, CUTS)) continue
      found.add(`${describe(element)} leaves ${describe(box)}`)
      break
    }
  }
  return [...found]
}
