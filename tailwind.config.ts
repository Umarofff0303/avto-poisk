import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        background: 'var(--background)',
        foreground: 'var(--foreground)',
        surface: 'var(--surface)',
        'surface-raised': 'var(--surface-raised)',
        muted: 'var(--muted)',
        border: {
          DEFAULT: 'var(--border)',
          hover: 'var(--border-hover)',
        },
        primary: {
          DEFAULT: 'var(--accent)',
          foreground: '#FFFFFF',
        },
        teal: {
          50: '#F5F8EF',
          100: '#E7EFD9',
          200: '#D5E6B8',
          300: '#C5DE9B',
          400: '#B5D681',
          500: '#93B663',
          600: '#77964D',
          700: '#5C783B',
          800: '#40552B',
          900: '#2C3B20',
          950: '#1B2715',
        },
        success: 'var(--success)',
        danger: 'var(--danger)',
        stock: 'var(--success)',
        order: '#3B82F6',
      },
      fontFamily: {
        sans: ['var(--font-sans)'],
        display: ['var(--font-display)'],
        mono: ['var(--font-mono)'],
      },
      letterSpacing: {
        display: '-0.03em',
      },
      borderRadius: {
        panel: '0.375rem',
      },
      keyframes: {
        'soft-in': {
          from: { opacity: '0', transform: 'translateY(5px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'soft-in': 'soft-in 220ms ease-out both',
      },
    },
  },
  plugins: [],
};

export default config;
