/** @type {import('tailwindcss').Config} */
export default {
  theme: {
    extend: {
      colors: {
        gold: {
          50: '#FEF9E7',
          100: '#FDF2CF',
          200: '#FBE5A0',
          300: '#F9D871',
          400: '#F7CB42',
          500: '#B8860B',
          600: '#9A7009',
          700: '#7C5A07',
          800: '#5E4405',
          900: '#403003',
        },
        navy: {
          50: '#E8ECF1',
          100: '#C4D4E8',
          200: '#9DB2D8',
          300: '#7691C8',
          400: '#506EB8',
          500: '#1A3A52',
          600: '#162F47',
          700: '#12253C',
          800: '#0E1B31',
          900: '#0A1126',
        },
        cream: '#F9F7F4',
        taupe: '#8B7B7B',
      },
      fontFamily: {
        playfair: ['Playfair Display', 'serif'],
        lora: ['Lora', 'serif'],
        inter: ['Inter', 'sans-serif'],
      },
      borderRadius: {
        8: '8px',
      },
      boxShadow: {
        subtle: '0 2px 8px rgba(0, 0, 0, 0.06)',
        'subtle-lg': '0 4px 12px rgba(0, 0, 0, 0.08)',
      },
      typography: {
        DEFAULT: {
          css: {
            fontFamily: 'Inter, sans-serif',
          },
        },
      },
    },
  },
  plugins: [],
};
