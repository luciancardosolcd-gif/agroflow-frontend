import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // ── Semantic design tokens (map to CSS variables) ──────
        canvas:  'var(--canvas)',
        surface: 'var(--surface)',
        overlay: 'var(--overlay)',
        fill: {
          DEFAULT: 'var(--fill)',
          hover:   'var(--fill-hover)',
        },
        line: {
          DEFAULT: 'var(--line)',
          strong:  'var(--line-strong)',
        },
        ink: {
          DEFAULT: 'var(--ink)',
          soft:    'var(--ink-soft)',
          dim:     'var(--ink-dim)',
        },
        brand: {
          DEFAULT: 'var(--brand)',
          hover:   'var(--brand-hover)',
          fg:      'var(--brand-fg)',
          subtle:  'var(--brand-subtle)',
          border:  'var(--brand-border)',
        },
        // ── Keep legacy palette for backward compat ─────────────
        primary: {
          50: '#f0fdf4', 100: '#dcfce7', 200: '#bbf7d0',
          300: '#86efac', 400: '#4ade80', 500: '#22c55e',
          600: '#16a34a', 700: '#15803d', 800: '#166534',
          900: '#14532d', 950: '#052e16',
        },
        dark: {
          900: '#0a0f0a', 800: '#111811', 700: '#1a251a',
          600: '#243324', 500: '#2d4030',
        },
      },
      fontFamily: {
        sans:    ['DM Sans', 'system-ui', 'sans-serif'],
        display: ['DM Sans', 'system-ui', 'sans-serif'],
        mono:    ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      fontSize: {
        '2xs': ['10px', { lineHeight: '1.5' }],
        xs:    ['11px', { lineHeight: '1.5' }],
        sm:    ['12px', { lineHeight: '1.5' }],
        base:  ['13px', { lineHeight: '1.57' }],
        md:    ['14px', { lineHeight: '1.5' }],
        lg:    ['16px', { lineHeight: '1.4' }],
        xl:    ['18px', { lineHeight: '1.3' }],
        '2xl': ['22px', { lineHeight: '1.25' }],
        '3xl': ['28px', { lineHeight: '1.2' }],
        '4xl': ['36px', { lineHeight: '1.1' }],
      },
      borderRadius: {
        none:    '0',
        sm:      '4px',
        DEFAULT: '6px',
        md:      '8px',
        lg:      '10px',
        xl:      '14px',
        '2xl':   '18px',
        full:    '9999px',
      },
      boxShadow: {
        xs:    '0 1px 2px 0 rgba(0,0,0,.06)',
        sm:    '0 1px 3px 0 rgba(0,0,0,.08)',
        DEFAULT: '0 2px 8px 0 rgba(0,0,0,.10)',
        md:    '0 4px 16px 0 rgba(0,0,0,.12)',
        lg:    '0 8px 24px 0 rgba(0,0,0,.14)',
        modal: '0 24px 64px 0 rgba(0,0,0,.26)',
        inner: 'inset 0 1px 2px 0 rgba(0,0,0,.08)',
        none:  'none',
      },
      spacing: {
        '4.5':  '1.125rem',
        '13':   '3.25rem',
        '15':   '3.75rem',
        '18':   '4.5rem',
      },
    },
  },
  plugins: [],
}

export default config
