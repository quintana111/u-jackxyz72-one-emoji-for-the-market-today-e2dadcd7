import * as fs from 'node:fs';
import * as path from 'node:path';

// The locked entry: one emoji (U+1FA78 DROP OF BLOOD) plus one newline.
const ENTRY = '🩸\n';

// A candidate destination pairs a raw location string with how that
// string should be interpreted: a directory to drop entry.txt into,
// or a literal file path to write to directly.
interface Candidate {
  raw: string;
  mode: 'directory' | 'file';
}

function intoDirectory(raw: string): Candidate {
  return { raw, mode: 'directory' };
}

function intoFile(raw: string): Candidate {
  return { raw, mode: 'file' };
}

// Classifier for the argv[2] case: an existing directory means
// "join entry.txt", anything else is taken as the file path itself.
function classifyArgv(raw: string): Candidate {
  let info: fs.Stats | null = null;
  try {
    info = fs.statSync(path.resolve(raw));
  } catch {
    info = null;
  }
  return info !== null && info.isDirectory() ? intoDirectory(raw) : intoFile(raw);
}

// Priority table, scanned top to bottom; the first row that yields a
// non-empty value wins. Each row pairs a probe with the wrapper that
// classifies its value.
const TABLE: Array<{
  probe: () => string | undefined;
  wrap: (value: string) => Candidate;
}> = [
  { probe: () => process.env.MAKEFUN_OUTPUT_DIR, wrap: intoDirectory },
  { probe: () => process.env.OUTPUT_PATH, wrap: intoFile },
  { probe: () => process.argv[2], wrap: classifyArgv },
];

function pickTarget(): string {
  for (const row of TABLE) {
    const value = row.probe();
    if (value === undefined || value === '') {
      continue;
    }
    const candidate = row.wrap(value);
    const base = path.resolve(candidate.raw);
    return candidate.mode === 'directory' ? path.join(base, 'entry.txt') : base;
  }
  return '/output/entry.txt';
}

const target = pickTarget();
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, ENTRY, 'utf8');
