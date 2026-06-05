/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        edu: {
          bg: '#101620',
          surface: '#161d2a',
          elevated: '#1c2636',
          border: '#2d3a4d',
          muted: '#94a3b8',
          fg: '#e8eef7',
          accent: '#2dd4bf',
          accentHover: '#5eead4',
          accentDark: '#0d9488',
        },
      },
      boxShadow: {
        edu: '0 4px 24px -4px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(45, 58, 77, 0.5)',
        'edu-accent': '0 4px 20px -2px rgba(45, 212, 191, 0.25)',
      },
    },
  },
  plugins: [],
};
