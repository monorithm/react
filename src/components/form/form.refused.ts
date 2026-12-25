// The values that the server refused (contract: form, clause form/server-errors).
import { controlByName, isOff } from './form.fields'

/** The values of one name as a text, to find a change. */
const valueOf = (data: FormData, name: string): string =>
  JSON.stringify(data.getAll(name).map((value) => (typeof value === 'string' ? value : [value.name, value.size, value.lastModified])))

export interface Refused {
  /** An answer of the server with these names. */
  start: (names: string[]) => void
  /** The error of the server goes away. With no name: each of them. */
  forget: (name?: string) => void
  has: (name: string) => boolean
  /** The user does something. read: reads the form one time, with the values before the first action after the answer. */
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
  // undefined: the value is not known, because the field is disabled or because nothing read it.
  const values = new Map<string, string | undefined>()
  let acted = false
  return {
    start(names) {
      acted = false
      values.clear()
      for (const name of names) values.set(name, undefined)
    },
    forget(name) {
      if (name === undefined) values.clear()
      else values.delete(name)
    },
    has: (name) => values.has(name),
    act(read) {
      if (!acted) read?.()
      acted = true
    },
    stays(form, data, name) {
      const control = controlByName(form, name)
      const now = control && isOff(control) ? undefined : valueOf(data, name)
      const before = values.get(name)
      if (acted && before !== undefined) return now === undefined || now === before
      values.set(name, now)
      return true
    },
  }
}
