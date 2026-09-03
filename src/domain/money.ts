export function formatCop(amount: number, withSymbol = true): string {
  const n = Math.round(amount)
  const grouped = groupCop(Math.abs(n))
  const body = withSymbol ? `$${grouped}` : grouped
  return n < 0 ? `−${body}` : body
}

/** Colombian grouping: $1.000 and $1'000.000 */
function groupCop(n: number): string {
  const withDots = String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const parts = withDots.split('.')
  if (parts.length <= 1) return withDots
  let result = parts[parts.length - 1]
  for (let i = parts.length - 2; i >= 0; i -= 1) {
    const fromRight = parts.length - 1 - i
    const sep = fromRight % 2 === 1 ? '.' : "'"
    result = `${parts[i]}${sep}${result}`
  }
  return result
}

export function parseDigits(raw: string): number {
  const digits = raw.replace(/\D/g, '')
  if (!digits) return 0
  return Number(digits)
}

export function digitsFromInput(raw: string, max = 12): string {
  return raw.replace(/\D/g, '').slice(0, max)
}

export function formatLastFour(lastFour: string | null | undefined): string | null {
  if (!lastFour || lastFour.length !== 4) return null
  return `•••• ${lastFour}`
}

export function assertIntegerPesos(amount: number): void {
  if (!Number.isInteger(amount)) {
    throw new Error('Amount must be integer pesos')
  }
}
