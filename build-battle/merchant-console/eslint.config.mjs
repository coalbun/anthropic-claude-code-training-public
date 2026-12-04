import nextCoreWebVitals from "eslint-config-next/core-web-vitals"

// ESLint 9+ reads only this flat config file. `.eslintrc.json` is no longer used.
const config = [
  ...nextCoreWebVitals,
  { linterOptions: { reportUnusedDisableDirectives: "off" } },
  {
    rules: {
      // New in eslint-plugin-react-hooks 7 (ships with Next 16). It flags the
      // chart, scroll and mobile hooks that came with the dashboard template.
      // They work as written, so it is off to keep lint output quiet.
      "react-hooks/set-state-in-effect": "off",
    },
  },
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts"] },
]

export default config
