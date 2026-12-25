// The errors of a form, from the page. A field can find its own error, and then the form does not know it. Thus the form
// reads what assistive technology gets: aria-invalid, aria-errormessage, aria-describedby, and the accessible name.

/** The errors by the name of the field. A name with no text has no error. */
export type FormErrors = Readonly<Record<string, string | undefined>>

/** One error in the summary. */
export interface FormProblem {
  /** The key of its row. It stays the same while the summary shows, thus the row keeps the focus. */
  key: number
  /** The root of the field. An error for no field has null. */
  field: Element | null
  /** The name that the app gave to the error. */
  name?: string
  /** The accessible name of the field. */
  label: string
  /** The text of the error. */
  text: string
}

/**
 * The fields of the language. A component that only contains fields is not in the list, for example a Card or an address.
 * form.fields.test.tsx fails when a field of the package is not here.
 */
const FIELD = [
  'checkbox',
  'code-entry',
  'combobox',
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
  .join()

/** The elements of the attributes that hold ids, for example aria-labelledby. */
const refsOf = (element: Element, attribute: string): Element[] =>
  (element.getAttribute(attribute) ?? '').split(/\s+/).flatMap((id) => (id && element.ownerDocument.getElementById(id)) || [])

/** The text of an element on one line, with no hidden part and with no word "optional" of a label. */
function textOf(element: Element): string {
  const copy = element.cloneNode(true) as Element
  for (const part of copy.querySelectorAll('[aria-hidden="true"], [data-part^="optional"]')) part.remove()
  return (copy.textContent ?? '').replace(/\s+/g, ' ').trim()
}

/** True for an element that the user can go to with the Tab key. */
const canTab = (element: Element | null): element is HTMLElement =>
  element instanceof HTMLElement &&
  element.tabIndex >= 0 &&
  !element.matches(':disabled, [type="hidden"]') &&
  !element.closest('[hidden], [inert], [aria-hidden="true"]')

/**
 * The controls of a field: first the control of its label, then the control with the error, then the others in the sequence
 * of the page. Thus the focus goes to the text of an editor, and not to its toolbar.
 */
function controlsOf(field: Element): HTMLElement[] {
  const labelled = [...field.querySelectorAll('label')].map((label) => label.control)
  return [...labelled, ...field.querySelectorAll('[aria-invalid="true"]'), field, ...field.querySelectorAll('*')].filter(canTab)
}

/** The first control below an element. */
export const firstControl = (element: Element | null): HTMLElement | undefined => [...(element?.querySelectorAll('*') ?? [])].find(canTab)

/** The accessible name of a field: the name of its group, else the name of its control. */
function labelOf(field: Element): string {
  const groups = [field, ...field.querySelectorAll('*')].filter((element) => element.matches('[role="group"], [role="radiogroup"]'))
  for (const element of [...groups, ...controlsOf(field).slice(0, 1)]) {
    // The first element is the label. A money field also has its currency in its name.
    const label = refsOf(element, 'aria-labelledby')[0] ?? (element as HTMLInputElement).labels?.[0]
    const name = label ? textOf(label) : element.getAttribute('aria-label')
    if (name) return name
  }
  return ''
}

/** The element with the text of the error. A description can also have the text of the app or a counter. */
function errorOf(control: Element): Element | undefined {
  const about = refsOf(control, 'aria-describedby')
  return refsOf(control, 'aria-errormessage')[0] ?? about.find((element) => element.matches('[data-part^="error"]')) ?? about.at(-1)
}

/**
 * The root of the field of a control. A field can contain a different one, for example the country of a phone number: then
 * the root is the outer field. A control of the app is its own field, and a hidden control of the app has no field.
 */
export function fieldOf(control: Element, form: Element): Element | null {
  let field: Element | null = null
  for (let root = control.closest(FIELD); root && form.contains(root); root = root.parentElement?.closest(FIELD) ?? null) field = root
  return field ?? (canTab(control) ? control : null)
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

/** The field that sends its value under this name. */
export function fieldByName(form: Element, name: string): Element | null {
  const control = name === '' ? undefined : [...form.querySelectorAll('[name]')].find((element) => element.getAttribute('name') === name)
  return control ? fieldOf(control, form) : null
}

/** Each error of the form in the sequence of the fields: the errors that the fields show, and the errors of the app. */
export function problemsOf(form: Element, errors: FormErrors): FormProblem[] {
  const found = new Map<Element, Omit<FormProblem, 'key'>>()
  // One error can have more than one control, for example the boxes of a code.
  const texts = new Set<Element>()
  for (const control of form.querySelectorAll('[aria-invalid="true"]:not([aria-hidden="true"])')) {
    const field = fieldOf(control, form)
    const error = errorOf(control)
    if (!field || found.has(field) || (error && texts.has(error))) continue
    if (error) texts.add(error)
    found.set(field, { field, label: labelOf(field), text: error ? textOf(error) : '' })
  }
  const given = Object.entries(errors).flatMap(([name, text]) => (text ? [{ field: fieldByName(form, name), name, text }] : []))
  const named = new Set<Element | null>()
  for (const { field, name, text } of given) {
    if (field && !found.has(field)) found.set(field, { field, name, label: labelOf(field), text })
    named.add(field)
  }
  // A field with no value can have no control with its name, for example a list with no selection. Its text tells the field.
  const others = given.flatMap(({ field, name, text }) => {
    if (field) return []
    const shown = [...found.values()].find((problem) => problem.text === text && !named.has(problem.field))
    if (shown) named.add(shown.field)
    return shown ? [] : [{ field, name, label: '', text }]
  })
  const fields = [...found.entries()].sort(([a], [b]) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
  return [...fields.map(([, problem]) => problem), ...others].map((problem, key) => ({ ...problem, key }))
}

/** The errors of the summary that stay, with their new text. An error that was not in the summary does not come into it. */
export function keepProblems(summary: readonly FormProblem[], now: readonly FormProblem[]): readonly FormProblem[] {
  const next = summary.flatMap((old) => {
    const problem = now.find((other) => other.field === old.field && (old.field || other.name === old.name))
    return problem ? { ...problem, key: old.key } : []
  })
  const same = next.length === summary.length && next.every((problem, i) => problem.text === summary[i]?.text && problem.label === summary[i]?.label)
  return same ? summary : next
}

/** Moves the focus to the control of a field, and brings the full field into view: a bar at an edge does not cover it. */
export function focusField(field: Element): void {
  for (const control of controlsOf(field)) {
    control.focus({ preventScroll: true })
    if (field.contains(field.ownerDocument.activeElement)) break
  }
  field.scrollIntoView?.({ block: 'center' })
}

/** The values of one name as a text, to find a change. */
export const valueOf = (data: FormData, name: string): string =>
  JSON.stringify(data.getAll(name).map((value) => (typeof value === 'string' ? value : [value.name, value.size, value.lastModified])))
