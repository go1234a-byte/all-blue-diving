/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        ink: '#1B2236',
        paper: '#F4F6F8',
        card: '#FFFFFF',
        line: '#DFE4EA',
        muted: '#68758A',
        brand: '#E4572E',
        sea: '#1E8A8A',
        sun: '#F2B134',
        film: '#FF8A1E',
      },
      fontFamily: {
        mono: ['Courier', 'monospace'],
      },
    },
  },
  plugins: [],
};
