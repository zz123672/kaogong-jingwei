/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#0f172a', soft: '#475569', mute: '#64748b' },
        brand: { 50: '#eef4ff', 100: '#dbe6fe', 500: '#2f5fe0', 600: '#1d4ed8', 700: '#1a43b8' },
        official: '#047857',
        warn: '#b45309',
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"PingFang SC"', '"Microsoft YaHei"', '"Noto Sans SC"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(15,23,42,.04), 0 8px 24px -12px rgba(15,23,42,.12)',
      },
    },
  },
  plugins: [],
};
