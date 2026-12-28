#!/usr/bin/env node
/**
 * Docs path check: every `src/…` or `scripts/…` path named in the README, the
 * AI instructions or docs/ must exist, so docs don't point to moved files.
 *
 * Usage:  pnpm check:docs   (part of `pnpm verify`)
 *
 * Paths count from sport-hub/ or from the repo root, and may leave out the
 * extension. Patterns such as `src/lib/*.ts` or `src/app/<page>` are skipped.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = join(dirname(fileURLToPath(import.meta.url)), '..');
const root = join(app, '..');

const files = [
  'README.md',
  'AGENTS.md',
  'CLAUDE.md',
  'sport-hub/CLAUDE.md',
  ...readdirSync(join(root, 'docs'), { recursive: true }).filter((f) => f.endsWith('.md')).map((f) => join('docs', f)),
];

const PATH = /(?<![\w@-])(?:src|scripts)\/[^\s`'"()|,:;#]+/g;
const EXTENSIONS = ['', '.ts', '.tsx', '.js', '.mjs', '.sh'];

const pathExists = (path) =>
  [app, root].some((base) => EXTENSIONS.some((extension) => existsSync(join(base, path + extension))));

// "src/lib/auth.ts](…)" in a Markdown link, or "src/lib/auth.ts." at the end of a sentence.
const withoutTrailingMarks = (path) => path.replace(/[.\]]+$/, '');

let checked = 0;
const missing = [];
for (const file of files) {
  readFileSync(join(root, file), 'utf8').split('\n').forEach((line, index) => {
    for (const [match] of line.matchAll(PATH)) {
      if (/[*<>{}…]|\.\.\./.test(match)) continue;
      const path = withoutTrailingMarks(match);
      checked += 1;
      if (!pathExists(match) && !pathExists(path)) missing.push(`${file}:${index + 1}  ${path}`);
    }
  });
}

if (missing.length > 0) {
  console.error(`✗ ${missing.length} path(s) in the docs don't exist:`);
  for (const entry of missing) console.error(`  - ${entry}`);
  process.exit(1);
}
console.log(`✓ Docs paths: ${checked} paths in ${files.length} files exist.`);
