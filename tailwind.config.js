/** สีทั้งหมดอ้างอิงจาก CSS variables (ดู src/lib/theme.js) เพื่อให้เปลี่ยนธีมสีได้แบบ real-time */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'rgb(var(--c-bg) / <alpha-value>)',
        surface: 'rgb(var(--c-surface) / <alpha-value>)',
        ink: 'rgb(var(--c-ink) / <alpha-value>)',
        muted: 'rgb(var(--c-muted) / <alpha-value>)',
        line: 'rgb(var(--c-line) / <alpha-value>)',
        accent: 'rgb(var(--c-accent) / <alpha-value>)',
        'accent-ink': 'rgb(var(--c-accent-ink) / <alpha-value>)',
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', '"Noto Serif Thai"', 'serif'],
        sans: ['"Prompt"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
