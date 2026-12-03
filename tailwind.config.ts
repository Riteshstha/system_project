import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        'canvas': 'rgb(var(--color-canvas) / <alpha-value>)',
        'surface': 'rgb(var(--color-surface) / <alpha-value>)',
        'ink': 'rgb(var(--color-ink) / <alpha-value>)',
        'muted': 'rgb(var(--color-muted) / <alpha-value>)',
        'subtle': 'rgb(var(--color-subtle) / <alpha-value>)',
        'line': 'rgb(var(--color-line) / <alpha-value>)',
        'sidebar': 'rgb(var(--color-sidebar) / <alpha-value>)',
        'bg': 'rgb(var(--color-canvas) / <alpha-value>)',
        'bg-elevated': 'rgb(var(--color-surface) / <alpha-value>)',
        'border': 'rgb(var(--color-line) / <alpha-value>)',
        'text': 'rgb(var(--color-ink) / <alpha-value>)',
        'text-muted': 'rgb(var(--color-muted) / <alpha-value>)',
        'text-subtle': 'rgb(var(--color-subtle) / <alpha-value>)',
        brand: { DEFAULT: 'rgb(var(--color-primary) / <alpha-value>)', fg: '#fff', 200: '#bae6fd' },
        accent: {
          DEFAULT: 'rgb(var(--color-accent) / <alpha-value>)',
          hover: 'rgb(var(--color-accent-hover) / <alpha-value>)',
          soft: 'rgb(var(--color-accent-soft) / <alpha-value>)',
        },
        success: {
          DEFAULT: 'rgb(var(--color-success) / <alpha-value>)',
          soft: 'rgb(var(--color-success-soft) / <alpha-value>)',
        },
        warning: {
          DEFAULT: 'rgb(var(--color-warning) / <alpha-value>)',
          soft: 'rgb(var(--color-warning-soft) / <alpha-value>)',
        },
        error: {
          DEFAULT: 'rgb(var(--color-error) / <alpha-value>)',
          soft: 'rgb(var(--color-error-soft) / <alpha-value>)',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'var(--font-sans)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        xs: ['0.75rem', { lineHeight: '1.125rem' }],
        sm: ['0.875rem', { lineHeight: '1.375rem' }],
        base: ['1rem', { lineHeight: '1.625rem' }],
        lg: ['1.125rem', { lineHeight: '1.75rem' }],
        xl: ['1.5rem', { lineHeight: '2rem' }],
        '2xl': ['2rem', { lineHeight: '2.375rem', letterSpacing: '-0.02em' }],
        '3xl': ['3rem', { lineHeight: '3.25rem', letterSpacing: '-0.03em' }],
        '4xl': ['4rem', { lineHeight: '4.25rem', letterSpacing: '-0.04em' }],
      },
      boxShadow: {
        sm: '0 1px 2px rgb(0 0 0 / 0.05)',
        md: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
        lg: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
        xl: '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
      },
      borderRadius: {
        sm: '0.25rem',
        md: '0.375rem',
        lg: '0.5rem',
        xl: '0.75rem',
        '2xl': '1rem',
      },
      spacing: {
        section: '6rem',
      },
    },
  },
  plugins: [],
};

export default config;