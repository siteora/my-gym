/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { 950: '#080B0A', 900: '#0B100E', 850: '#111715', 800: '#161D1A', 700: '#1D2622' },
        neon: { DEFAULT: '#25E6A0', dim: '#17B37B', deep: '#0C3A2A' },
        gold: { DEFAULT: '#D6B875', dim: '#B99A5B', deep: '#3A3020' },
        chrome: { DEFAULT: '#F1F3F2', muted: '#929B96', faint: '#7E8884' },
      },
      fontWeight: { 600: '600', 700: '700', 800: '800' },
      fontFamily: {
        sans: ['Inter', 'Tajawal', 'system-ui', 'sans-serif'],
        display: ['Sora', 'Tajawal', 'Inter', 'sans-serif'],
      },
      boxShadow: {
        glass: '0 1px 0 0 rgba(255,255,255,0.06) inset, 0 20px 60px -30px rgba(0,0,0,0.9)',
        glow: '0 0 0 1px rgba(37,230,160,0.18), 0 12px 40px -12px rgba(37,230,160,0.35)',
        goldglow: '0 0 0 1px rgba(214,184,117,0.22), 0 12px 40px -14px rgba(214,184,117,0.35)',
      },
      borderRadius: { '2xl': '1.25rem', '3xl': '1.75rem' },
    },
  },
  plugins: [],
}
