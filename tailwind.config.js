/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: '#D4784C', light: '#F0C4A8', dark: '#A85A32' },
        bg: { DEFAULT: '#FEFAF6', card: '#FFFFFF', map: '#F5F0E8' },
        text: { DEFAULT: '#2C2416', secondary: '#7A6E5E', muted: '#B8A99A' },
        success: '#6B9E5A',
        warning: '#E8A838',
        error: '#D45252',
        info: '#5A8EBE',
        clay: '#CC7540',
        sage: '#7C9A6B',
        blush: '#F0C0B0',
        sky: '#7BA8C0',
        wheat: '#E8D5B7',
        ember: '#D4644A',
        moss: '#6B8A5F',
      },
      fontFamily: {
        display: ['ZCOOL KuaiLe', 'cursive'],
        body: ['Nunito', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      borderRadius: {
        sm: '8px',
        md: '14px',
        lg: '24px',
        full: '9999px',
      },
      boxShadow: {
        card: '0 2px 8px rgba(44, 36, 16, 0.08)',
        float: '0 8px 24px rgba(44, 36, 16, 0.15)',
        deep: '0 16px 40px rgba(44, 36, 16, 0.25)',
      },
      spacing: {
        xs: '4px',
        sm: '8px',
        md: '16px',
        lg: '24px',
        xl: '32px',
      },
      transitionDuration: {
        fast: '150ms',
        normal: '250ms',
        slow: '400ms',
      },
      keyframes: {
        wobbleIn: {
          '0%': { transform: 'scale(0) rotate(-15deg)', opacity: '0' },
          '60%': { transform: 'scale(1.15) rotate(3deg)', opacity: '1' },
          '80%': { transform: 'scale(0.95) rotate(-1deg)' },
          '100%': { transform: 'scale(1) rotate(0deg)', opacity: '1' },
        },
        floatUp: {
          '0%': { transform: 'translateY(20px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        gentlePulse: {
          '0%, 100%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(1.06)' },
        },
        slideUp: {
          '0%': { transform: 'translateY(100%)' },
          '100%': { transform: 'translateY(0)' },
        },
        slideRight: {
          '0%': { transform: 'translateX(100%)' },
          '100%': { transform: 'translateX(0)' },
        },
        catWink: {
          '0%, 90%, 100%': { transform: 'rotate(0deg)' },
          '95%': { transform: 'rotate(10deg)' },
        },
      },
      animation: {
        'wobble-in': 'wobbleIn 0.4s ease-out',
        'float-up': 'floatUp 0.25s ease-out',
        'gentle-pulse': 'gentlePulse 2s ease-in-out infinite',
        'slide-up': 'slideUp 0.35s cubic-bezier(0.25, 0.1, 0.25, 1)',
        'slide-right': 'slideRight 0.35s cubic-bezier(0.25, 0.1, 0.25, 1)',
        'cat-wink': 'catWink 4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
