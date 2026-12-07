import shared from '@repo/eslint-config';

export default [
  ...shared,
  { ignores: ['**/dist/**', '**/.next/**', '**/release/**', '**/node_modules/**'] },
];
