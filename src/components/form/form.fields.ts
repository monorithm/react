// The fields of a form, from the page: the root of a field, its form, its controls, and its label. The form does not know its
// fields in React, because a field can be in a component of the app.
import { flushSync } from 'react-dom'
import { treeOf } from '@monorithm/react/hooks/use-form-reset'

/**
 * The fields of the language. A component that only contains fields is not in the list, for example a Card. An address is a
 * group of fields, and its location is one of them. form.fields.test.tsx fails when a field of the package is not here.
 */
const FIELD = [
  'checkbox',
  'code-entry',
  'combobox',
  'composer',
  'date-picker',
  'date-range-picker',
  'file-upload',
  'locale-picker',
  'multi-combobox',
  'option-group',
  'phone-field',
  'radio-group',
  'rich-text-editor',
  'segmented-control',
  'select',
  'slider',
  'stepper',
  'switch',
  'text-field',
]
  .map((id) => `[data-mono="${id}"]`)
  .concat('[data-mono="address-field"][data-part="location"]')
  .join()
const GROUP = '[role="group"], [role="radiogroup"], fieldset'
/**
 * An element that its component or the app hides from assistive technology. While a list or a dialog is open, Base UI hides the
 * rest of the page too, and it gives a mark to it. The fields in this rest are in view, thus they do not count as hidden.
 */
export const UNHEARD = '[aria-hidden="true"]:not([data-base-ui-inert], [data-base-ui-inert] *)'
const HIDDEN = `[hidden], [inert], ${UNHEARD}`

/** The elements of the attributes that hold ids, for example aria-labelledby. */
export const refsOf = (element: Element, attribute: string): Element[] =>
  (element.getAttribute(attribute) ?? '').split(/\s+/).flatMap((id) => (id && treeOf(element).getElementById(id)) || [])

/** The text of an element on one line, with no hidden part and no word "optional". A label can contain its control. */
export function textOf(element: Element): string {
  const copy = element.cloneNode(true) as Element
  for (const part of copy.querySelectorAll('[aria-hidden="true"], [data-part^="optional"], select, textarea, button')) part.remove()
  return (copy.textContent ?? '').replace(/\s+/g, ' ').trim()
}

/** True for a control of a field. Its field can be disabled or in a closed section, and it has a label there too. */
function isControl(element: Element, field: Element): element is HTMLElement {
  if (!(element instanceof HTMLElement) || element.tabIndex < 0 || element.matches('[type="hidden"]')) return false
  const hidden = element.closest(HIDDEN)
  return !hidden || (hidden !== field && hidden.contains(field))
}

/** True for a control that can get the focus now. */
const canFocus = (control: HTMLElement): boolean => !control.matches(':disabled') && !control.closest(HIDDEN)

/**
 * The controls of a field: first the control of its label, then the control with the error, then the others in the sequence
 * of the page. Thus the focus goes to the text of an editor, and not to its toolbar.
 */
function controlsOf(field: Element): HTMLElement[] {
  const labelled = [...field.querySelectorAll('label')].flatMap((label) => label.control ?? [])
  return [...labelled, ...field.querySelectorAll('[aria-invalid="true"]'), field, ...field.querySelectorAll('*')].filter((element) =>
    isControl(element, field),
  )
}

/** The root of a control of the app. The controls of a group with one name are one field, for example radio buttons. */
function ownRoot(control: Element, form: HTMLFormElement): Element | null {
  if (control.matches('[type="radio"], [type="checkbox"]')) {
    const { name, type } = control as HTMLInputElement
    const isSame = (other: Element) => name !== '' && other.matches(`[type="${type}"]`) && other.getAttribute('name') === name
    const group = control.closest(GROUP)
    const all = [...(group?.querySelectorAll('input, select, textarea') ?? [])]
    if (group && !group.contains(form) && all.length > 1 && all.every(isSame)) return group
    return [...form.elements].find(isSame) ?? control
  }
  return control.matches(GROUP) || isControl(control, control) ? control : null
}

/**
 * The root of the field of a control. A field can contain a different one, for example the country of a phone number: then
 * the root is the outer field. A hidden control of the app has no field.
 */
export function fieldOf(control: Element, form: HTMLFormElement): Element | null {
  let field: Element | null = null
  for (let root = control.closest(FIELD); root && !root.contains(form); root = root.parentElement?.closest(FIELD) ?? null) field = root
  return field ?? ownRoot(control, form)
}

/** True for a field of the language. */
export const isOfLanguage = (field: Element): boolean => field.matches(FIELD)

/** The form that sends a field: the form with the id of its property form, else the form around it. */
export function formOf(field: Element): Element | null {
  const named = field.matches('[form]') ? field : field.querySelector('[form]')
  return named ? treeOf(field).getElementById(named.getAttribute('form') ?? '') : field.closest('form')
}

/**
 * True for a control that the browser does not send, because the app disabled it or its fieldset. The user cannot correct it.
 * The controls in the legend of a disabled fieldset stay on.
 */
export function isOff(control: Element): boolean {
  if (control.matches(':disabled, [aria-disabled="true"]')) return true
  const set = control.closest('fieldset[disabled]')
  return set !== null && !set.querySelector(':scope > legend')?.contains(control)
}

/** The control that sends its value under this name. */
export const controlByName = (form: HTMLFormElement, name: string): Element | undefined =>
  name === '' ? undefined : [...form.elements].find((control) => control.getAttribute('name') === name)

/** The field that sends its value under this name. */
export function fieldByName(form: HTMLFormElement, name: string): Element | null {
  const control = controlByName(form, name)
  return control ? fieldOf(control, form) : null
}

/** The form, and its fields that are in a different place of the page (the property form of a field). */
export function areasOf(form: HTMLFormElement): Element[] {
  const outside = [...form.elements].filter((control) => !form.contains(control))
  return [form, ...new Set(outside.map((control) => fieldOf(control, form) ?? control))]
}

/** The accessible name of a field: the name of its group, else the name of its control. */
export function labelOf(field: Element): string {
  const groups = [field, ...field.querySelectorAll('*')].filter((element) => element.matches(GROUP))
  for (const element of [...groups, ...controlsOf(field).slice(0, 1)]) {
    // The first element is the label. A money field also has its currency in its name.
    const label = refsOf(element, 'aria-labelledby')[0] ?? element.querySelector(':scope > legend') ?? (element as HTMLInputElement).labels?.[0]
    const name = label ? textOf(label) : element.getAttribute('aria-label')
    if (name) return name
  }
  return ''
}

const OPEN = '[aria-expanded="true"]'

/**
 * True for a field with an open list or an open calendar: the user did not leave the field. A list that is always in view is
 * in the field, and it is not an open list.
 */
export function isOpen(field: Element): boolean {
  const controls = [field, ...field.querySelectorAll(OPEN)].filter((control) => control.matches(OPEN))
  return controls.some((control) => !refsOf(control, 'aria-controls').some((list) => field.contains(list)))
}

/** The first control of the first field of a form. A link or a button before it is not a field. */
export function firstField(form: HTMLFormElement): HTMLElement | undefined {
  for (const control of form.elements) {
    if (control.matches('button, fieldset, output, [type="button"], [type="submit"], [type="reset"]') && !control.closest(FIELD)) continue
    const target = controlsOf(fieldOf(control, form) ?? control).find(canFocus)
    if (target) return target
  }
  return undefined
}

/** Goes to an element with no animation, also when the page of the app has one (form/motion). */
export const goTo = (element: Element | null | undefined, block: ScrollLogicalPosition): void =>
  element?.scrollIntoView?.({ block, behavior: 'instant' })

const CLOSED = '[hidden="until-found"], details:not([open])'

/** Opens the closed sections around a field. An Accordion opens as for the search of the browser. */
function openSections(field: Element): void {
  for (let box = field.closest(CLOSED); box; box = box.parentElement?.closest(CLOSED) ?? null) {
    if (box instanceof HTMLDetailsElement) box.open = true
    else flushSync(() => box.dispatchEvent(new Event('beforematch', { bubbles: true })))
  }
}

/** Moves the focus to the control of a field, and brings the full field into view: a bar at an edge does not cover it. */
export function focusField(field: Element): void {
  openSections(field)
  const control = controlsOf(field).find((one) => {
    one.focus({ preventScroll: true })
    return field.contains(treeOf(field).activeElement)
  })
  goTo(field, 'center')
  if (!control) return
  const { top } = control.getBoundingClientRect()
  goTo(control, 'nearest')
  if (Math.abs(control.getBoundingClientRect().top - top) < 1) return
  // The field is higher than the window: its label shows, and its control stays in view.
  goTo(field, 'start')
  goTo(control, 'nearest')
}
