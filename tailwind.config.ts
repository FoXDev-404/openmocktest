import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['selector', '[data-theme="dark"]'],
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['var(--font-display)', 'system-ui', 'sans-serif'],
        sans: [
          'var(--font-inter)',
          'var(--font-devanagari)',
          'system-ui',
          '-apple-system',
          'sans-serif',
        ],
        mono: ['var(--font-mono)', 'monospace'],
      },
      colors: {
        site: {
          canvas: 'var(--site-canvas)',
          surface: 'var(--site-surface)',
          'surface-translucent': 'var(--site-surface-translucent)',
          'surface-hover': 'var(--site-surface-hover)',
          ink: 'var(--site-ink)',
          muted: 'var(--site-muted)',
          link: 'var(--site-link)',
          border: 'var(--site-border)',
          'subtle-border': 'var(--site-subtle-border)',
          'control-border': 'var(--site-control-border)',
          'success-surface': 'var(--site-success-surface)',
          'success-surface-hover': 'var(--site-success-surface-hover)',
          'success-border': 'var(--site-success-border)',
          'success-text': 'var(--site-success-text)',
          'success-ink': 'var(--site-success-ink)',
          'danger-surface': 'var(--site-danger-surface)',
          'danger-surface-hover': 'var(--site-danger-surface-hover)',
          'danger-border': 'var(--site-danger-border)',
          'danger-text': 'var(--site-danger-text)',
          'review-surface': 'var(--site-review-surface)',
          'review-surface-hover': 'var(--site-review-surface-hover)',
          'review-border': 'var(--site-review-border)',
          'review-text': 'var(--site-review-text)',
          'info-surface': 'var(--site-info-surface)',
          'info-surface-hover': 'var(--site-info-surface-hover)',
          'info-border': 'var(--site-info-border)',
          'info-text': 'var(--site-info-text)',
        },
        navy: {
          700: '#16345E',
          800: '#0F2544',
          900: '#0F2544',
          950: '#0B1120',
        },
        brand: {
          50: '#EFF6FF',
          100: '#DBEAFE',
          600: '#2563EB',
          700: '#1D4ED8',
          800: '#1E40AF',
        },
        saffron: {
          50: '#FFFBEB',
          100: '#FEF3C7',
          500: '#F59E0B',
          600: '#D97706',
        },
      },
      boxShadow: {
        glass: '0 24px 60px -15px rgba(3, 10, 24, 0.72), inset 0 1px 0 0 rgba(255, 255, 255, 0.12)',
        card: '0 10px 30px -12px rgba(15, 23, 42, 0.08)',
        'card-hover': '0 20px 40px -14px rgba(15, 23, 42, 0.14)',
      },
    },
  },
  plugins: [],
};

export default config;
