/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#070c17",
          900: "#0b1120",
          850: "#0f172a",
          800: "#141d31",
          700: "#1e2a45",
          600: "#2b3b5e",
        },
        gold: {
          300: "#e5ca87",
          400: "#d6b262",
          500: "#c9a24b",
          600: "#a88435",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
      },
    },
  },
  plugins: [],
};
