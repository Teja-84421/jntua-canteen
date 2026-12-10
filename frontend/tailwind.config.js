/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#F8FAFC",
        line: "#E5EAF0",
        ink: { 900: "#2B3441", 700: "#394454", 500: "#66707F", 400: "#8A93A0", 300: "#B3BAC4" },
        primary: { 50: "#EEF3F8", 100: "#DCE6F0", 200: "#B9CDE1", 300: "#93B0CF", 400: "#6E93BA", 500: "#527DA8", 600: "#44698F", 700: "#38567A", 800: "#2E4562" },
        secondary: { 50: "#F0F6F3", 100: "#DCEBE4", 200: "#BAD7C9", 300: "#9AC3B0", 400: "#8CB8A5", 500: "#78A995", 600: "#5F917C", 700: "#4B7463" },
        accent: { 50: "#FDF6EA", 100: "#FAEBD0", 200: "#F4D7A5", 400: "#EDC389", 500: "#E8B66D", 600: "#D49A45", 700: "#A9772D" },
      },
      fontFamily: { sans: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"] },
      boxShadow: { card: "0 1px 2px rgba(57,68,84,0.05), 0 1px 3px rgba(57,68,84,0.06)", pop: "0 10px 30px rgba(57,68,84,0.12)" },
    },
  },
  plugins: [],
};
