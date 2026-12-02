/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Cascadia Code', 'Consolas', 'monospace'],
      },
      colors: {
        surface: {
          950: '#07090d',
          900: '#0c0f15',
          850: '#111620',
          800: '#161c28',
          700: '#222b3d',
        },
        racing: {
          cyan: '#00d4ff',
          lime: '#22c55e',
          amber: '#f59e0b',
          red: '#ef4444',
          purple: '#a855f7',
          blue: '#3b82f6',
        },
      },
    },
  },
  plugins: [],
};
