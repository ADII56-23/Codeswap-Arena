/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#070708',
          900: '#0a0a0b',
          850: '#0e0e11',
          800: '#121215',
          750: '#18181c',
          700: '#1f1f24',
          600: '#27272e',
        },
        arena: {
          yellow: '#facc15',
          yellowHover: '#fde047',
          gold: '#eab308',
          glow: 'rgba(250, 204, 21, 0.08)',
        }
      }
    },
  },
  plugins: [],
}
