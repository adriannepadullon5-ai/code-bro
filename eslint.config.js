const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  globalIgnores(['dist/*', 'coverage/*', '.expo/*', 'node_modules/*']),
  expoConfig,
  {
    rules: {
      // The UI intentionally uses apostrophes and quotes in human copy.
      'react/no-unescaped-entities': 'off',
    },
  },
]);
