import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Mona Sans"', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Mona Sans"', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        canvas: 'var(--color-paper)',
        card: 'var(--color-paper-2)',
        cardHover: 'var(--color-paper-3)',
        accent: 'var(--color-accent)',
        accentGlow: 'var(--color-focus)',
        muted: 'var(--color-muted)',
      },
    },
  },
  plugins: [],
};

export default config;
