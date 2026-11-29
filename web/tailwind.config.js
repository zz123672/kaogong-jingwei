/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#1e3a5f',
          dark: '#16293f',
          light: '#2c5a86',
          50: '#eff4f9',
          100: '#dde7f1',
        },
        // 兼容旧类名：brand-* 统一指向深蓝主色
        brand: { 50: '#eff4f9', 100: '#dde7f1', 300: '#8fa9c2', 500: '#2c5a86', 600: '#1e3a5f', 700: '#16293f' },
        line: '#e5e7eb',
        mist: '#f5f7fa',
        ink: { DEFAULT: '#1f2937', soft: '#4b5563', mute: '#6b7280' },
        official: '#0f7a5a',
        warn: '#b45309',
      },
      fontFamily: {
        // 标题专用：思源宋体子集（19KB，只含标题字），缺失字自动回退系统衬线
        'serif-cn': ['"GK Serif"', '"Songti SC"', 'STSong', 'STZhongsong', 'SimSun', 'serif'],
        sans: [
          '-apple-system', 'BlinkMacSystemFont', '"PingFang SC"', '"Microsoft YaHei"',
          '"Noto Sans SC"', 'system-ui', 'sans-serif',
        ],
      },
      boxShadow: {
        card: '0 1px 2px rgba(30,58,95,.04)',
        float: '0 8px 24px -12px rgba(30,58,95,.18)',
      },
      maxWidth: { page: '1100px' },
    },
  },
  plugins: [],
};
