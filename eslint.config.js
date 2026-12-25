// Otomatik kod denetimi: tanımsız ad, kullanılmayan değişken ve benzeri hatalar testlerden önce yakalanır.
import js from '@eslint/js';
import globals from 'globals';

const kurallar = {
  ...js.configs.recommended.rules,
  'no-empty': 'off',
  'no-control-regex': 'off',
  'no-misleading-character-class': 'off',
  // { gizli, ...kalan } yazımı alanı ayıklamak içindir
  'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', ignoreRestSiblings: true }],
};
export default [
  { ignores: ['web/lib/**', 'node_modules/**', 'site/**', 'web-dist/**', 'app/**'] },
  {
    files: ['web/**/*.js'],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.serviceworker },
    },
    rules: kurallar,
  },
  {
    files: ['test/**/*.mjs', 'araclar/**/*.{js,mjs}', '*.js'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: { ...globals.node, ...globals.browser } },
    rules: kurallar,
  },
];
