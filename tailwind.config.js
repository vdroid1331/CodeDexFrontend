/** @type {import('tailwindcss').Config} */
const shape = { "--rounded-btn": "0.5rem", "--rounded-box": "0.625rem", "--btn-text-case": "none", "--animation-btn": "0" };

export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {},
  },
  plugins: [require("daisyui")],
  daisyui: {
    logs: false,
    // The same colors as in src/theme.css
    themes: [
      {
        "codedex-dark": {
          "color-scheme": "dark",
          primary: "#3ecf7a",
          "primary-content": "#08170e",
          secondary: "#29292e",
          accent: "#4c8dff",
          neutral: "#29292e",
          "neutral-content": "#ececf0",
          "base-100": "#1f1f22",
          "base-200": "#29292e",
          "base-300": "#35353b",
          "base-content": "#ececf0",
          info: "#4c8dff",
          success: "#3ecf7a",
          warning: "#f5b83d",
          error: "#ff6b6b",
          ...shape,
        },
      },
      {
        "codedex-light": {
          "color-scheme": "light",
          primary: "#12803f",
          "primary-content": "#ffffff",
          secondary: "#e6e8ec",
          accent: "#1d63d8",
          neutral: "#f4f5f7",
          "neutral-content": "#1d1f24",
          "base-100": "#ffffff",
          "base-200": "#e6e8ec",
          "base-300": "#d9dce2",
          "base-content": "#1d1f24",
          info: "#1d63d8",
          success: "#12803f",
          warning: "#9a6200",
          error: "#c92f2f",
          ...shape,
        },
      },
    ],
  },
};
