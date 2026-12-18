/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: '#111412',
        elev: '#171B18',
        elev2: '#1C211D',
        paper: '#E8E4D8',
        paperdim: '#CFCAB9',
        muted: '#A7A9A2',
        dim: '#777D78',
        line: 'rgba(232,228,216,0.14)',
        linestrong: 'rgba(232,228,216,0.32)',
        green: '#A8C686',
        greenmuted: '#8FAF83',
        amber: '#D6A45C',
        red: '#C97A6A',
      },
      fontFamily: {
        serif: ['"DM Serif Display"', 'Georgia', 'serif'],
        body: ['"Source Serif 4"', 'Georgia', 'serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
      }
    },
  },
  plugins: [],
}
