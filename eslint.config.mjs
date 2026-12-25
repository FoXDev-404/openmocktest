import { dirname } from 'path';
import { fileURLToPath } from 'url';
import { FlatCompat } from '@eslint/eslintrc';
import { bilingualEslintPlugin } from './eslint/require-devanagari-lang.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  {
    plugins: {
      bilingual: bilingualEslintPlugin,
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': 'error',
      'bilingual/require-devanagari-lang': 'error',
    },
  },
  {
    ignores: [
      'node_modules/**',
      '.next/**',
      '.open-next/**',
      '.wrangler/**',
      'out/**',
      'build/**',
      'bundled/**',
      'design/**',
      'qa-audit/**',
      'next-env.d.ts',
      'cloudflare-env.d.ts',
    ],
  },
];

export default eslintConfig;
