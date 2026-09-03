import { formatCop } from '../domain/money'

export function Keypad({
  digits,
  onChange,
}: {
  digits: string
  onChange: (next: string) => void
}) {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', '⌫']

  function press(key: string) {
    if (key === '⌫') {
      onChange(digits.slice(0, -1))
      return
    }
    if (key === '000') {
      if (!digits) return
      onChange((digits + '000').slice(0, 12))
      return
    }
    const base = digits === '0' ? '' : digits
    onChange((base + key).slice(0, 12))
  }

  const amount = Number(digits || '0')

  return (
    <div>
      <p className="mb-3 text-center font-serif text-4xl tabular text-ink">{formatCop(amount)}</p>
      <div className="grid grid-cols-3 gap-2">
        {keys.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => press(key)}
            className="min-h-[52px] rounded-2xl bg-elevated text-xl font-semibold"
          >
            {key}
          </button>
        ))}
      </div>
    </div>
  )
}
