/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: "#0F172A",
          light: "#1E293B",
        },
        brand: {
          primary: "#0F2557",
          secondary: "#6D28D9",
          accent: "#38BDF8",
        },
      },
    },
  },
  plugins: [],
};
