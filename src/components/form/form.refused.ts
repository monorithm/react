// The values that the server refused (contract: form, clause form/server-errors).
import { controlByName, isOff } from './form.fields'

/** A value as data that a text can hold. An input with no file gives a new file at each read, with the time of the read. */
const plain = (value: FormDataEntryValue) =>
  typeof value === 'string' ? value : value.name === '' && value.size === 0 ? null : [value.name, value.size, value.lastModified]
/** The values of one name as a text, to find a change. */
const valueOf = (data: FormData, name: string): string => JSON.stringify(data.getAll(name).map(plain))
/** The values of these names as a text, to find a change after a render. A file that the app adds to the data has the time of the read. */
export const contentOf = (data: FormData, names: string[]): string =>
  JSON.stringify(names.map((name) => data.getAll(name).map((value) => (typeof value === 'string' ? value : [value.name, value.size]))))

export interface Refused {
  /** An answer of the server with these names. */
  start: (names: string[]) => void
  /** The error of the server goes away. With no name: each of them. */
  forget: (name?: string) => void
  has: (name: string) => boolean
  /** The user does something. read: reads the values that are not known, before this action changes one of them. */
  act: (read?: () => void) => void
  /** True until the user changes the value. */
  stays: (form: HTMLFormElement, data: FormData, name: string) => boolean
}

/**
 * An error of the server stays until the user changes the value of its field. Before that, the app can change the value, for
 * example to remove a space at its end, and it can disable the field for the time of the send. Thus the value that counts is
 * the value at the first action of the user after the answer.
 */
export function createRefused(): Refused {
  // undefined: the value is not known, because the field is disabled, because it is not in the form, or because nothing read it.
  const values = new Map<string, string | undefined>()
  // The names that had no field. A field in a dialog comes into the form and goes out of it, and this does not change its value.
  const away = new Set<string>()
  let acted = false
  return {
    start(names) {
      acted = false
      away.clear()
      values.clear()
      for (const name of names) values.set(name, undefined)
    },
    forget(name) {
      if (name === undefined) values.clear()
      else values.delete(name)
    },
    has: (name) => values.has(name),
    act(read) {
      if (!acted || [...values.values()].includes(undefined)) read?.()
      acted = true
    },
    stays(form, data, name) {
      const control = controlByName(form, name)
      const before = values.get(name)
      if (!control && !data.has(name) && (before === undefined || away.has(name))) return Boolean(away.add(name))
      // A field with no value can have a disabled control that only tells its name (data-empty): then the value is known.
      const off = control && isOff(control) && !control.matches('[type="hidden"][data-empty]')
      const now = off ? undefined : valueOf(data, name)
      if (acted && before !== undefined) return now === undefined || now === before
      // In the form element, a field that comes with a value is a new value of the user, for example the first one of a list of
      // tags. The same is true for a value with no field, for example a voice note that the app adds to the data.
      if (acted && away.has(name) && (!control || form.contains(control)) && data.getAll(name).some(plain)) return false
      values.set(name, now)
      return true
    },
  }
}
