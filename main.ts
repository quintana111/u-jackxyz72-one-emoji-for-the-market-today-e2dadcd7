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

// Directory probe for the argv[2] case: true only when the resolved
// path exists and is a directory; any stat failure means "not a
// directory", so the value is treated as a literal file path.
function isDirectory(raw: string): boolean {
  try {
    return fs.statSync(path.resolve(raw)).isDirectory();
  } catch {
    return false;
  }
}

// Classifier for the argv[2] case: an existing directory means
// "join entry.txt", anything else is taken as the file path itself.
function classifyArgv(raw: string): Candidate {
  return isDirectory(raw) ? intoDirectory(raw) : intoFile(raw);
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
  const found = TABLE.map((row) => {
    const value = row.probe();
    return value === undefined || value === '' ? null : row.wrap(value);
  }).find((candidate): candidate is Candidate => candidate !== null);
  if (found === undefined) {
    return '/output/entry.txt';
  }
  const base = path.resolve(found.raw);
  return found.mode === 'directory' ? path.join(base, 'entry.txt') : base;
}

const target = pickTarget();
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, ENTRY, 'utf8');
