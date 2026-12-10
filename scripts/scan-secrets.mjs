#!/usr/bin/env node
/**
 * Pre-commit secret scan.
 *
 * Checks every tracked-style file in the repo (minus build output and
 * dependencies) for API keys, private keys, keypair files and filled-in
 * environment files. Run with `npm run scan:secrets`.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, extname, basename } from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'coverage',
  '.vite',
]);
const TEXT_EXT = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.json', '.md', '.css',
  '.html', '.yml', '.yaml', '.toml', '.sh', '.txt', '.example', '',
]);

const CHECKS = [
  {
    name: 'CoinGecko key literal',
    test: (line) => /x-cg-(pro|demo)-api-key["']?\s*[:=]\s*["'][A-Za-z0-9-]{8,}["']/.test(line),
    hint: 'Remove the key value and keep it in the hosting environment variables.',
  },
  {
    name: 'CoinGecko key format',
    test: (line) => /\bCG-[A-Za-z0-9]{15,}\b/.test(line),
    hint: 'Looks like a real CoinGecko key.',
  },
  {
    name: 'PEM private key',
    test: (line) => /-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(line),
    hint: 'Private keys must never be committed.',
  },
  {
    name: 'Solana keypair array',
    test: (line) => /\[\s*(?:\d{1,3}\s*,\s*){40,}\d{1,3}\s*\]/.test(line),
    hint: 'This looks like a solana-keygen keypair file.',
  },
  {
    name: 'Stripe-style secret key',
    test: (line) => /\bsk_(live|test)_[A-Za-z0-9]{16,}\b/.test(line),
    hint: 'Live credentials do not belong in this repo.',
  },
  {
    name: 'JWT or long bearer token',
    test: (line) =>
      /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/.test(line),
    hint: 'Remove the token.',
  },
];

const ENV_SECRETS = [/^COINGECKO_API_KEY\s*=\s*(.+)$/, /^BILL_SIGNING_SECRET\s*=\s*(.+)$/];
const PLACEHOLDER = /^(|["']?<.*>["']?|your[-_ ].*|replace[-_ ].*|xxx+|placeholder|change[-_ ]?me)$/i;

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const path = join(dir, entry);
    const info = statSync(path);
    if (info.isDirectory()) {
      yield* walk(path);
    } else if (info.isFile()) {
      yield path;
    }
  }
}

/** True when git ignores the file, so it can never reach a commit. */
function isGitIgnored(relPath) {
  try {
    execFileSync('git', ['check-ignore', '-q', relPath], {
      stdio: 'ignore',
      cwd: ROOT,
    });
    return true;
  } catch {
    return false;
  }
}

const findings = [];
let scanned = 0;
let skippedLocalEnv = 0;

for (const path of walk(ROOT)) {
  const rel = relative(ROOT, path);
  const name = basename(rel);
  const ext = extname(rel);

  if (/\.env|^\.env/.test(name) && name !== '.env.example') {
    if (isGitIgnored(rel)) {
      // A local, ignored env file is expected during development. It is never
      // read here and never committed.
      skippedLocalEnv += 1;
    } else {
      findings.push({ file: rel, line: 1, name: 'Tracked environment file', hint: `Remove ${name} from git (git rm --cached) and keep values in the hosting environment variables.` });
    }
    continue;
  }
  if (!TEXT_EXT.has(ext)) continue;
  if (statSync(path).size > 2_000_000) continue;

  scanned += 1;
  const lines = readFileSync(path, 'utf8').split(/\r?\n/);
  lines.forEach((line, index) => {
    for (const check of CHECKS) {
      if (check.test(line)) {
        findings.push({ file: rel, line: index + 1, name: check.name, hint: check.hint });
      }
    }
    if (name === '.env.example') {
      for (const pattern of ENV_SECRETS) {
        const match = pattern.exec(line.trim());
        if (match) {
          const value = (match[1] ?? '').trim().replace(/^["']|["']$/g, '');
          if (!PLACEHOLDER.test(value)) {
            findings.push({ file: rel, line: index + 1, name: 'Real value in .env.example', hint: '.env.example must contain names only.' });
          }
        }
      }
    }
  });
}

if (findings.length > 0) {
  console.error(`\nSecret scan failed: ${findings.length} finding(s)\n`);
  for (const finding of findings) {
    console.error(`  ${finding.file}:${finding.line}  ${finding.name}`);
    console.error(`    → ${finding.hint}`);
  }
  console.error('\nCommit blocked. Fix the findings and run this again.\n');
  process.exit(1);
}

console.log(
  `Secret scan clean: ${scanned} text files checked, no keys found` +
    (skippedLocalEnv > 0
      ? ` (${skippedLocalEnv} ignored local env file${skippedLocalEnv === 1 ? '' : 's'} skipped).`
      : '.'),
);
