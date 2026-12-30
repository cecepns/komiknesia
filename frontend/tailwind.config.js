/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        display: ['"Space Grotesk"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      colors: {
        nb: {
          cream: '#FBF8F1',
          paper: '#FFFFFF',
          ink: '#111827',
          violet: '#6D4AFF',
          lime: '#CAFF33',
          amber: '#FFD43B',
        },
        primary: {
          50: '#f3f1ff',
          100: '#e9e5ff',
          200: '#d5ccff',
          300: '#b7a6ff',
          400: '#9175ff',
          500: '#6D4AFF',
          600: '#5b3df5',
          700: '#4a2cd9',
          800: '#0f172a',
          900: '#0a0e1a',
          950: '#09090b',
        },
        secondary: {
          50: '#f7fee7',
          100: '#ecfccb',
          200: '#d9f99d',
          300: '#CAFF33',
          400: '#a3e635',
          500: '#84cc16',
          600: '#65a30d',
          700: '#4d7c0f',
          800: '#3f6212',
          900: '#365314',
        },
        gray: {
          50: '#f9fafb',
          100: '#f3f4f6',
          200: '#e5e7eb',
          300: '#d1d5db',
          400: '#9ca3af',
          500: '#6b7280',
          600: '#4b5563',
          700: '#374151',
          800: '#1f2937',
          900: '#111827',
          950: '#09090b',
        }
      },
      boxShadow: {
        'nb': '4px 4px 0px #111827',
        'nb-sm': '2px 2px 0px #111827',
        'nb-lg': '6px 6px 0px #111827',
      },
      backgroundColor: {
        'primary-dark': '#09090b',
      }
    },
  },
  plugins: [
    require('@tailwindcss/typography'),
  ],
}
