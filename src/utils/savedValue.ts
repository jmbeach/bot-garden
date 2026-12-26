type Name = "token" | "theme";

const currentKey = (name: Name) => `bot-garden-${name}`;
// From when the project was called Claude Garden.
const oldKey = (name: Name) => `claude-garden-${name}`;

/**
 * Reads a value from local storage, first moving it to its current name if it is
 * only saved under the old one. The old entry never outlives a read.
 */
// @spec CONN-KEY-006, CONN-KEY-007, THEME-PICK-005, THEME-PICK-006
export function readSaved(name: Name): string | null {
  const current = localStorage.getItem(currentKey(name));
  const old = localStorage.getItem(oldKey(name));
  if (old === null) return current;
  if (current === null) localStorage.setItem(currentKey(name), old);
  localStorage.removeItem(oldKey(name));
  return current ?? old;
}

export function save(name: Name, value: string) {
  localStorage.setItem(currentKey(name), value);
}

/** Removes a value under both names, so that an old one cannot come back. */
// @spec CONN-KEY-008
export function forgetSaved(name: Name) {
  localStorage.removeItem(currentKey(name));
  localStorage.removeItem(oldKey(name));
}
