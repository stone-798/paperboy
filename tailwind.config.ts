import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        wechat: {
          bg: "#ededed",
          bubble: "#95ec69",
          bubbleOther: "#ffffff",
          header: "#ededed",
          input: "#f7f7f7",
          border: "#d9d9d9",
        },
      },
    },
  },
  plugins: [],
};

export default config;
