import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        stark: {
          bg: "#080D14",
          panel: "#101C29",
          cyan: "#00C8E8",
          blue: "#42A9FF",
          text: "#E4F5FF",
          amber: "#F0A64A",
          success: "#30D69A",
          alert: "#F05D67",
        },
      },
      fontFamily: {
        mono: ["Consolas", "JetBrains Mono", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
