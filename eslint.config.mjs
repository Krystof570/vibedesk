import parser from "@typescript-eslint/parser";
export default [
  {
    files: ["**/*.ts", "**/*.tsx"],
    languageOptions: { parser },
    rules: {
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-debugger": "error",
      "no-unreachable": "error",
      "no-duplicate-case": "error",
      "no-constant-binary-expression": "error",
      "no-dupe-keys": "error",
    },
  },
];
