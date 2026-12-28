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
          primary: '#141419',
          hover: '#25252f',
          light: '#f1f0f5',
          accent: '#8f5cff',
          dark: '#09090c',
          surface: '#ffffff',
          bg: '#f6f6f7',
          card: '#ffffff',
          border: '#e7e7ec',
          text: '#0e0e11',
          muted: '#6e6e78',
        },
        obsidian: {
          canvas: '#f6f6f7',
          darkCanvas: '#09090c',
          tray: '#e9e9ee',
          darkTray: '#1a1a21',
          pill: '#0b0b0f',
          glow: '#9a72ff',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        'canvas': '0 20px 44px -16px rgba(15, 15, 22, 0.16)',
        'tool': '0 4px 20px -2px rgba(0, 0, 0, 0.08)',
        'obsidian': '0 14px 30px -12px rgba(11, 11, 15, 0.42), inset 0 0 22px rgba(154, 114, 255, 0.36)',
        'obsidian-dock': '0 18px 40px -10px rgba(8, 8, 12, 0.55)',
      }
    },
  },
  plugins: [],
}
