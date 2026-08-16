/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Surface levels for dark mode
        surface: {
          deepest: '#05070C',
          deeper: '#0A0D12',
          deep: '#0F131C',
          mid: '#161D2B',
          elevated: '#1E2636',
        },
        // Accent colors (will be customized later)
        accent: {
          primary: '#38BDF8',
          muted: '#1E3A8A',
        },
      },
    },
  },
  plugins: [],
};
