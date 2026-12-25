// A field that saves its own value (contract: text-field/save): the value that the app has, and if the user changed it. The
// rule for each doubt: a save that is not necessary is better than a change that nobody saves.

/** A value that the app gave. */
interface Given {
  value: unknown
}

/** A save that is in progress. */
export interface Save {
  value: unknown
  /** The state before the save. */
  given: Given | null
}

export interface SaveState {
  /** The user changed the value. */
  change: () => void
  /** The app gave a value that is not the value of the user. isEditing: the user is in the field. */
  give: (value: unknown, isEditing: boolean) => void
  /** The form went back to its first value. */
  reset: (value: unknown) => void
  /** Starts a save. The result is null when there is no change to save. */
  start: (value: unknown) => Save | null
  /** The end of a save. */
  end: (save: Save, isSaved: boolean) => void
}

export function createSaveState(first: unknown): SaveState {
  /** The last value that the app has for sure. */
  let confirmed = first
  /** The saves in progress, the oldest first. */
  let saves: Save[] = []
  /** The user changed the value, and there is no save with this change. */
  let isChanged = false
  /**
   * The value that the app gave during a change or during a save. It can be the value of the user with a correction, for
   * example a text with no space at its end, or a new value of the app. The field cannot know it, thus it saves.
   */
  let given: Given | null = null

  /** The value that the app has when the saves in progress are complete. */
  const latest = () => (saves.length > 0 ? saves.at(-1)?.value : confirmed)

  const state: SaveState = {
    change() {
      isChanged = true
    },
    give(value, isEditing) {
      if (saves.length === 0 && !(isEditing && isChanged)) {
        confirmed = value
        given = null
        isChanged = false
        return
      }
      given = { value }
    },
    reset(value) {
      isChanged = false
      state.give(value, false)
    },
    start(value) {
      if (!isChanged) return null
      isChanged = false
      const isKnown = given === null || Object.is(given.value, latest())
      if (isKnown && Object.is(value, latest())) return null
      const save = { value, given }
      saves.push(save)
      given = null
      return save
    },
    end(save, isSaved) {
      const at = saves.indexOf(save)
      // A later save is complete. The app has the value of that save.
      if (at < 0) return
      const isLatest = at === saves.length - 1
      if (isSaved) {
        confirmed = save.value
        saves = saves.slice(at + 1)
        return
      }
      saves.splice(at, 1)
      if (!isLatest) return
      isChanged = true
      given ??= save.given
    },
  }
  return state
}
