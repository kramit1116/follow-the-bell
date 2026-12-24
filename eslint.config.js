import js from '@eslint/js';
import ts from 'typescript-eslint';

export default ts.config(
  { ignores: ['dist', 'node_modules', 'src/sw.js'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  { files: ['tools/**/*.mjs'], languageOptions: { globals: { process: 'readonly', console: 'readonly', OfflineAudioContext: 'readonly', Buffer: 'readonly', btoa: 'readonly', window: 'readonly', document: 'readonly', performance: 'readonly' } } },
);
