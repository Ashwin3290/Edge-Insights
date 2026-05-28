/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
 darkMode: "class",
  theme: {
    
    extend: {
    keyframes: {
      shake: {
        '0%, 100%': { transform: 'translateX(0)' },
        '20%': { transform: 'translateX(-6px)' },
        '40%': { transform: 'translateX(6px)' },
        '60%': { transform: 'translateX(-4px)' },
        '80%': { transform: 'translateX(4px)' },
      },
    },
    animation: {
      shake: 'shake 0.4s ease-in-out',
    },
    fontFamily: {
      arial: ["Arial"],
    },
    colors: {
      mercury: "#8F96A3",
      silver: "#ECECEC",
      nightsky: "#292A33",
      imperium: "#202026",
      charcoal: "#3B3E46",
      electric: "#53ADFF",
      snow: "#FFFFFF",
      ice: "#F8F9FA",
      harvey: "#0037A4",
      capocollo: "#D9534F",
      canary: "#FFD100",
      skywalker: "#77BC1F",
    },
    },
  },
  plugins: [],
}