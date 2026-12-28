/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Chakra Petch"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        bf: {
          bg: '#080e14',
          panel: '#0e1722',
          panel2: '#121e2b',
          border: '#1e3346',
          orange: '#f26b1d',
          cyan: '#22d3ee',
          green: '#22c55e',
        },
      },
    },
  },
  plugins: [],
}
