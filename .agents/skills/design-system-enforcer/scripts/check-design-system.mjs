#!/usr/bin/env node

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = process.cwd();
const SCAN_DIRS = ['src/app', 'src/components', 'src/hooks'];
const EXTENSIONS = new Set(['.ts', '.tsx', '.css']);

/** @type {Array<{ name: string; regex: RegExp; message: string; skipFiles?: string[]; lineFilter?: (line: string) => boolean }>} */
const RULES = [
  {
    name: 'tailwind-v4-utility',
    regex: /\b(shadow-xs|shadow-2xs|outline-hidden|backdrop-blur-xs|aspect-4\/3|aspect-16\/10|z-1000)\b/,
    message: 'Tailwind v4 utility is unsupported in Tailwind v3.4 (use shadow-sm, outline-none, backdrop-blur-sm, aspect-[4/3], z-[1000]).',
  },
  {
    name: 'forbidden-heavy-style',
    regex: /\b(shadow-xl|shadow-2xl|rounded-3xl|rounded-t-3xl)\b/,
    message: 'Forbidden heavy shadow or 3xl radius (use shadow-sm/shadow-md and rounded/rounded-md).',
  },
  {
    name: 'dark-mode-override',
    regex: /\bdark:[a-zA-Z0-9_[\]/.-]+/,
    message: 'Remove dark: utility classes; AvtoPoisk stays locked in daylight catalog mode.',
  },
  {
    name: 'native-dialog',
    regex: /\b(?:window\.)?(alert|confirm|prompt)\s*\(/,
    message: 'Replace native alert/confirm/prompt with sonner toast or ConfirmDialog.',
    lineFilter: (line) => {
      const trimmed = line.trim();
      return !trimmed.startsWith('/*') && !trimmed.startsWith('*') && !trimmed.startsWith('//');
    },
  },
  {
    name: 'legacy-brand-color',
    regex: /(#007AFF|#0062CC|#EA580C|#C2410C|\borange-400\b|\btext-zinc-950\b)/i,
    message: 'Use unified brand tokens (--accent / --accent-hover / text-white) instead of legacy hex or low-contrast zinc-950.',
  },
  {
    name: 'unanimated-spinner',
    regex: /<(LoaderCircle|Loader2)\b(?![^>]*animate-spin)[^>]*>|border-t-transparent/,
    message: 'Loading spinner is missing animate-spin.',
    lineFilter: (line) => !line.includes('animate-spin'),
  },
];

function walk(dir, files = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      walk(full, files);
    } else if (EXTENSIONS.has(full.slice(full.lastIndexOf('.')))) {
      files.push(full);
    }
  }
  return files;
}

const violations = [];

for (const relDir of SCAN_DIRS) {
  const absDir = join(ROOT, relDir);
  let files = [];
  try {
    files = walk(absDir);
  } catch {
    continue;
  }

  for (const file of files) {
    const relPath = relative(ROOT, file).replace(/\\/g, '/');
    const lines = readFileSync(file, 'utf8').split(/\r?\n/);

    lines.forEach((line, index) => {
      for (const rule of RULES) {
        if (rule.skipFiles?.includes(relPath)) continue;
        if (rule.lineFilter && !rule.lineFilter(line)) continue;
        if (rule.regex.test(line)) {
          violations.push({
            file: relPath,
            line: index + 1,
            rule: rule.name,
            message: rule.message,
            snippet: line.trim().slice(0, 120),
          });
        }
      }
    });
  }
}

if (violations.length > 0) {
  console.error(`\n❌ Design system check failed with ${violations.length} violation(s):\n`);
  for (const v of violations) {
    console.error(`  ${v.file}:${v.line} [${v.rule}] ${v.message}`);
    console.error(`    → ${v.snippet}`);
  }
  process.exit(1);
}

console.log('✅ Design system check passed: 0 violations across src/app, src/components, and src/hooks.');
