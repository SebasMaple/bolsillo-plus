/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        cream: 'var(--bg)',
        elevated: 'var(--bg-elevated)',
        ink: 'var(--ink)',
        muted: 'var(--ink-muted)',
        teal: 'var(--teal)',
        'teal-soft': 'var(--teal-soft)',
        gold: 'var(--gold)',
        danger: 'var(--danger)',
        ok: 'var(--ok)',
        warn: 'var(--warn)',
        line: 'var(--line)',
      },
      fontFamily: {
        sans: [
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'sans-serif',
        ],
        serif: ['Iowan Old Style', 'Palatino Linotype', 'Palatino', 'Georgia', 'serif'],
      },
      minHeight: {
        touch: '44px',
      },
      boxShadow: {
        sheet: '0 -12px 40px rgba(28, 36, 33, 0.18)',
        card: '0 8px 24px rgba(28, 36, 33, 0.08)',
      },
    },
  },
  plugins: [],
}
