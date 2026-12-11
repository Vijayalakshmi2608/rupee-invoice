import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const roots = ['api', 'server', 'shared'];
const sourceExtensions = new Set(['.ts', '.tsx', '.mts', '.cts']);
const importPattern = /(?:from\s+|import\s*\(\s*|export\s+[^;\n]*?\sfrom\s*)(["'])(\.{1,2}\/[^"']+)\1/g;
const extensionPattern = /\.[A-Za-z0-9]+$/;
const failures = [];

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const filePath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await walk(filePath);
      continue;
    }
    if (!sourceExtensions.has(path.extname(entry.name))) continue;

    const source = await readFile(filePath, 'utf8');
    for (const match of source.matchAll(importPattern)) {
      const specifier = match[2];
      if (!extensionPattern.test(specifier)) {
        failures.push(`${filePath}: ${specifier}`);
      }
    }
  }
}

for (const root of roots) await walk(root);

if (failures.length > 0) {
  console.error('Extensionless relative imports found:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`Server import check passed: ${roots.join(', ')} use explicit relative file extensions.`);
