import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

const config = [
  { ignores: [".next/**", ".next-demo/**", "node_modules/**", "test-results/**", "playwright-report/**", "docs/**", "scripts/**", ".claude/**", "next-env.d.ts"] },
  ...coreWebVitals,
  ...typescript,
];

export default config;
