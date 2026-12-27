/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        scrl: {
          primary: '#f47ca4',
          hover: '#e86390',
          light: '#fdeaf1',
          accent: '#b8a6f8',
          dark: '#8d4f6a',
          surface: '#ffffff',
          bg: '#faf8fb',
          card: '#ffffff',
          border: '#ece8f1',
          text: '#1f1e24',
          muted: '#777382',
        },
        horizon: {
          rose: '#f47ca4',
          'rose-deep': '#e86390',
          blush: '#fdeaf1',
          lavender: '#b8a6f8',
          'lavender-soft': '#efeafe',
          sky: '#8bc6f8',
          'sky-soft': '#e8f3ff',
          peach: '#f9c3b8',
          'peach-soft': '#fff0ea',
          ink: '#1f1e24',
          muted: '#777382',
          canvas: '#faf8fb',
          'dark-canvas': '#0e0b16',
          'dark-surface': '#171324',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        'canvas': '0 24px 48px -18px rgba(176, 134, 198, 0.24)',
        'tool': '0 10px 30px -10px rgba(155, 114, 170, 0.16)',
        'morfy': '0 12px 34px -14px rgba(162, 122, 184, 0.18)',
        'morfy-rose': '0 12px 28px -10px rgba(244, 124, 164, 0.42)',
      }
    },
  },
  plugins: [],
}
