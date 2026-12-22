/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      gridTemplateColumns: {
        '13': 'repeat(13, minmax(0, 1fr))',
      },
      colors: {
        bg: {
          main: '#0D0E11',
          surface: '#16181D',
          card: '#1B1E24',
          subtle: '#22262F',
        },
        border: {
          subtle: '#2A2E37',
          DEFAULT: '#323742',
        },
        primary: {
          DEFAULT: '#F97316', // burnt orange
          hover: '#EA580C',
          dark: '#C2410C',
        },
        table: {
          felt: '#22382c',
          feltDark: '#192b21',
          rim: '#161d19',
          rail: '#0d1310'
        }
      }
    },
  },
  plugins: [],
}
