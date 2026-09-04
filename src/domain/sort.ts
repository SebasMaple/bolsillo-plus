/** Locale-aware alphabetical compare for Colombian Spanish labels. */
export function compareNames(a: string, b: string): number {
  return a.localeCompare(b, 'es', { sensitivity: 'base' })
}

export function sortByName<T extends { name: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => compareNames(a.name, b.name))
}
