/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef6ff',
          100: '#d9ebff',
          200: '#bcdbfa',
          300: '#8ec2f5',
          400: '#589fe8',
          500: '#2f7fd6',
          600: '#1f64b4',
          700: '#1a5092',
          800: '#1a4478',
          900: '#1a3a64',
        },
        ink: {
          50: '#f7f8fa',
          100: '#eef1f5',
          200: '#d9dee7',
          300: '#b7c0ce',
          400: '#8893a6',
          500: '#667285',
          600: '#4d586a',
          700: '#3d4656',
          800: '#2c3340',
          900: '#1b2029',
        },
      },
      fontFamily: {
        sans: ['"Source Sans 3"', 'Segoe UI', 'system-ui', 'sans-serif'],
        display: ['"Literata"', 'Georgia', 'serif'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(27, 32, 41, 0.06), 0 4px 12px rgba(27, 32, 41, 0.04)',
      },
    },
  },
  plugins: [require('@tailwindcss/typography')],
};
