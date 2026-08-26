import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

export default [
  {
    ignores: [".next/**", "node_modules/**", "next-env.d.ts"],
  },
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    rules: {
      // `any` appears where a third-party type is awkward to narrow. Flag it so it
      // does not spread further, without failing the build over what is already there.
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],

      // React Compiler advisories from eslint-plugin-react-hooks v7. Every occurrence
      // here is a "sync props into state on mount" or "read a ref during render"
      // pattern that costs an extra render but behaves correctly — none of them loops.
      // Kept visible as warnings rather than errors: reworking them touches the canvas
      // and editor internals, which is worth doing deliberately, not as lint cleanup.
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/immutability": "warn",
      "react-hooks/refs": "warn",
      "react-hooks/purity": "warn",
    },
  },
];
