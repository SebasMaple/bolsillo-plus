import type { CategoryIconId } from '../domain/categoryMeta'
import { CATEGORY_COLORS, CATEGORY_ICONS } from '../domain/categoryMeta'

function Icon({ d, size }: { d: string; size: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={d} />
    </svg>
  )
}

const PATHS: Record<CategoryIconId, string> = {
  food: 'M4 12h16M7 12V5m5 7V4m5 8V7M6 20h12',
  transport: 'M4 11h16l-1 8H5l-1-8zm3-6h10l1 6H6l1-6zM7 19v2m10-2v2',
  utilities: 'M13 3 6 14h6l-1 7 8-12h-6l1-6z',
  health: 'M12 21s-7-4.4-7-10a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 5.6-7 10-7 10z',
  housing: 'M4 10.5 12 4l8 6.5V20H4v-9.5zM9 20v-6h6v6',
  education: 'M3 10 12 5l9 5-9 5-9-5zm4 4.5V17c0 1.2 2.2 3 5 3s5-1.8 5-3v-2.5',
  leisure: 'M5 19V9l7-4 7 4v10M9 19v-6h6v6',
  clothes: 'M8 6l4 2 4-2 3 4-3 1v9H8V11L5 10l3-4z',
  home: 'M4 11 12 4l8 7v9H4v-9zm5 9v-6h6v6',
  cart: 'M5 6h2l1.5 9h9L20 8H8m1 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm9 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
  phone: 'M7 3h10v18H7zM11 18h2',
  gift: 'M4 10h16v10H4V10zm0 0V8h16v2M12 8V20M8 8c0-2 2-3 4-1 2-2 4-1 4 1',
  travel: 'M3 17h18M6 17l4-8h7l4 8M9 9V6h6',
  pet: 'M7 13c0 3 2.2 5 5 5s5-2 5-5-2-6-5-6-5 3-5 6zM6 8h.01M18 8h.01M8 5h.01M16 5h.01',
  gym: 'M6 8v8m12-8v8M9 10v4m6-4v4M4 10h2v4H4zm14 0h2v4h-2z',
  salary: 'M4 8h16v10H4V8zm2 0V6h12v2m-6 5h.01',
  transfer: 'M5 8h11M13 5l3 3-3 3M19 16H8m3 3-3-3 3-3',
  other: 'M12 6.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zm0 7a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zm0 7a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
}

export function CategoryIcon({
  name,
  size = 16,
}: {
  name: CategoryIconId
  size?: number
}) {
  return <Icon d={PATHS[name]} size={size} />
}

export function IconColorPickers({
  icon,
  color,
  onIcon,
  onColor,
}: {
  icon: CategoryIconId
  color: string
  onIcon: (icon: CategoryIconId) => void
  onColor: (color: string) => void
}) {
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {CATEGORY_ICONS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => onIcon(item)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-line"
            style={{
              background: icon === item ? color : 'transparent',
              color: icon === item ? '#fff' : 'var(--ink)',
            }}
          >
            <CategoryIcon name={item} size={16} />
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {CATEGORY_COLORS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => onColor(item)}
            className="h-8 w-8 rounded-full"
            style={{
              background: item,
              boxShadow: color === item ? '0 0 0 3px var(--ink)' : undefined,
            }}
          />
        ))}
      </div>
    </>
  )
}
