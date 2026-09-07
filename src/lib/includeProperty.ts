const STORAGE_KEY = 'includePropertyInNetWorth'

/** Persisted preference: include Bienes/Property in net-worth totals (default off). */
export function getIncludePropertyInNetWorth(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function setIncludePropertyInNetWorth(value: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, value ? '1' : '0')
  } catch {
    // Ignore quota / private mode failures.
  }
}
