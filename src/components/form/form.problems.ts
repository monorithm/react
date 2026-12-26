// The errors of a form, from the page. A field can find its own error, and then the form does not know it. Thus the form
// reads what assistive technology gets: aria-invalid, aria-errormessage, aria-describedby, and the accessible name.
import { treeOf } from '@monorithm/react/hooks/use-form-reset'
import { fieldByName, fieldOf, formOf, isOff, isOfLanguage, labelOf, refsOf, textOf, UNHEARD } from './form.fields'

/** The errors by the name of the field. A name with no text has no error. */
export type FormErrors = Readonly<Record<string, string | undefined>>

/** One error in the summary. */
export interface FormProblem {
  /** The key of its row. It stays the same while the summary shows, thus the row keeps the focus. */
  key: number
  /** The root of the field. An error for no field has null. */
  field: Element | null
  /** The name that the app gave to the error, else the name of the field in the data. */
  name?: string
  /** The accessible name of the field. */
  label: string
  /** The text of the error. */
  text: string
}

/** The element with the text of the error. A description can also have the text of the app or a counter. */
const errorOf = (control: Element): Element | undefined =>
  refsOf(control, 'aria-errormessage')[0] ?? refsOf(control, 'aria-describedby').find((element) => element.matches('[data-part^="error"]'))

/**
 * The text that explains a control with an error, when no element is its error text: the counter of an editor, or a
 * description of the app. The help of a field of the language is not an error.
 */
function reasonOf(control: Element, field: Element): Element | undefined {
  const about = refsOf(control, 'aria-describedby')
  const counter = about.find((element) => element.matches('[data-part="count"]'))
  return counter ?? (isOfLanguage(field) ? undefined : (about.find((element) => element.matches('[role="alert"], [id*="error" i]')) ?? about.at(-1)))
}

/** The name of a field in the data of the form. */
const nameOf = (field: Element): string | undefined =>
  (field.matches('[name]') ? field : field.querySelector('[name]'))?.getAttribute('name') ?? undefined

/** Each error of the form in the sequence of the fields: the errors that the fields show, and the errors of the app. */
export function problemsOf(form: HTMLFormElement, errors: FormErrors): FormProblem[] {
  const given = Object.entries(errors).flatMap(([name, text]) => (text ? [{ field: fieldByName(form, name), name, text }] : []))
  const found = new Map<Element, Omit<FormProblem, 'key'>>()
  // One error can have more than one control, for example the boxes of a code.
  const texts = new Set<Element>()
  // A field with the property form can be in a different place of the page.
  for (const control of treeOf(form).querySelectorAll('[aria-invalid="true"]')) {
    if (control.matches(UNHEARD)) continue
    const field = fieldOf(control, form)
    if (!field || found.has(field) || formOf(field) !== form || isOff(control)) continue
    // The app can give the text by name, and show it with no connection to its control.
    const own = given.find((other) => other.field === field)
    const reason = errorOf(control) ?? (own ? undefined : reasonOf(control, field))
    if (reason && texts.has(reason)) continue
    if (reason) texts.add(reason)
    found.set(field, { field, name: own?.name ?? nameOf(field), label: labelOf(field), text: reason ? textOf(reason) : (own?.text ?? '') })
  }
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

/** True for two errors of one field. React can replace the element of a field, for example with a new key. */
function isSame(old: FormProblem, now: FormProblem): boolean {
  if (old.field?.isConnected) return now.field === old.field
  return old.name === undefined ? now.name === undefined && now.label === old.label : now.name === old.name
}

/** The errors of the summary that stay, with their new text. An error that was not in the summary does not come into it. */
export function keepProblems(summary: readonly FormProblem[], now: readonly FormProblem[]): readonly FormProblem[] {
  const next = summary.flatMap((old) => {
    const problem = now.find((other) => isSame(old, other))
    return problem ? { ...problem, key: old.key } : []
  })
  const same = next.length === summary.length && next.every(({ field, text, label }, i) => field === summary[i]?.field && text === summary[i].text && label === summary[i].label)
  return same ? summary : next
}
