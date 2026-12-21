import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        canvas: '#090C12',
        card: '#11151E',
        cardHover: '#151A25',
        accent: '#3B82F6',
        accentGlow: '#60A5FA',
        muted: '#8B95A5',
      },
    },
  },
  plugins: [],
};

export default config;
