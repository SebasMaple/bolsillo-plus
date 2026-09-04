/** Small trophy glyph for completed credit-card min-use goals. */
export function TrophyIcon({ size = 16 }: { size?: number }) {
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
      <path d="M8 21h8" />
      <path d="M12 17v4" />
      <path d="M7 4h10v5a5 5 0 0 1-10 0V4z" />
      <path d="M7 6H5a2 2 0 0 0 2 4" />
      <path d="M17 6h2a2 2 0 0 1-2 4" />
    </svg>
  )
}
