import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const roots = ['apps', 'packages'];
const ignored = new Set(['node_modules', 'dist', '.next', 'coverage', 'release']);
const patterns = [
  { label: 'explicit any type', regex: /(?:\bany\s*\[\s*\]|:\s*any\b|\bas\s+any\b|<\s*any\s*>)/g },
  { label: 'unsafe TS suppression', regex: /@ts-(?:nocheck|ignore)\b/g },
];
const hits = [];
async function walk(dir) {
  let entries;
  try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
  for (const entry of entries) {
    if (entry.isDirectory() && !ignored.has(entry.name)) await walk(path.join(dir, entry.name));
    else if (entry.isFile() && /\.(?:ts|tsx|mts|cts)$/.test(entry.name)) {
      const file = path.join(dir, entry.name);
      const text = await readFile(file, 'utf8');
      for (const pattern of patterns) for (const match of text.matchAll(pattern.regex)) hits.push(`${file}: ${pattern.label}`);
    }
  }
}
for (const root of roots) await walk(root);
if (hits.length) { console.error(hits.join('\n')); process.exitCode = 1; }
else console.log('No prohibited TypeScript patterns found.');
