/**
 * `prettier --check` with reasons: for every unformatted file, prints a line diff
 * (- current, + what Prettier expects). Never writes files; exits 1 when something is unformatted.
 *
 * Usage: node scripts/format-check.mjs [globs...]
 */
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import * as prettier from 'prettier';

const DEFAULT_GLOB = 'src/**/*.{ts,tsx,js,jsx,json,css,scss,md}';
const CONTEXT = 2;
const MAX_DIFF_LINES = 4000; // LCS is O(n·m); bigger files only report the first difference

const red = (s) => `\x1b[31m${s}\x1b[0m`;
const green = (s) => `\x1b[32m${s}\x1b[0m`;
const cyan = (s) => `\x1b[36m${s}\x1b[0m`;
const dim = (s) => `\x1b[2m${s}\x1b[0m`;

/** Same file selection as the CLI (globs + .prettierignore): ask Prettier which files differ. */
const listDifferent = (globs) => {
  const bin = createRequire(import.meta.url).resolve('prettier/bin/prettier.cjs');
  const run = () => {
    try {
      const stdout = execFileSync(process.execPath, [bin, '--list-different', ...globs], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
      return { status: 0, stdout, stderr: '' };
    } catch (error) {
      return { status: error.status, stdout: error.stdout ?? '', stderr: error.stderr ?? '' };
    }
  };
  const { status, stdout, stderr } = run();

  // Prettier repeats config warnings once per file: print each distinct line once
  const warnings = [...new Set(stderr.split(/\r?\n/).filter(Boolean))];
  if (warnings.length) console.error(warnings.join('\n'));
  if (status !== 0 && status !== 1) process.exit(status ?? 2); // 2 = Prettier itself failed (e.g. syntax error)

  return stdout.split(/\r?\n/).filter(Boolean);
};

/** Makes otherwise invisible differences visible. */
const show = (line) => line.replace(/\t/g, '→   ').replace(/ +$/, (m) => '·'.repeat(m.length));

/** Line diff via LCS, grouped into hunks with context. */
const diffLines = (a, b) => {
  const n = a.length;
  const m = b.length;
  const lcs = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--) lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);

  const ops = [];
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) ops.push({ t: ' ', s: a[i], i: i++, j: j++ });
    else if (i < n && (j === m || lcs[i + 1][j] >= lcs[i][j + 1])) ops.push({ t: '-', s: a[i], i: i++, j });
    else ops.push({ t: '+', s: b[j], i, j: j++ });
  }

  const out = [];
  let k = 0;
  while (k < ops.length) {
    if (ops[k].t === ' ') {
      k++;
      continue;
    }
    let start = Math.max(0, k - CONTEXT);
    let end = k;
    // extend the hunk while changes are within 2·CONTEXT lines of each other
    while (end < ops.length) {
      let next = end;
      while (next < ops.length && ops[next].t === ' ') next++;
      if (next === ops.length || next - end > 2 * CONTEXT) break;
      while (next < ops.length && ops[next].t !== ' ') next++;
      end = next;
    }
    end = Math.min(ops.length, end + CONTEXT);
    out.push(cyan(`  @@ line ${ops[start].i + 1} @@`));
    for (const op of ops.slice(start, end)) {
      if (op.t === '-') out.push(red(`  - ${show(op.s)}`));
      else if (op.t === '+') out.push(green(`  + ${show(op.s)}`));
      else out.push(dim(`    ${op.s}`));
    }
    k = end;
  }
  return out;
};

const firstDifference = (a, b) => {
  const idx = a.findIndex((line, i) => line !== b[i]);
  const at = idx === -1 ? Math.min(a.length, b.length) : idx;
  return [cyan(`  @@ line ${at + 1} (file too large for a full diff) @@`), red(`  - ${show(a[at] ?? '<end of file>')}`), green(`  + ${show(b[at] ?? '<end of file>')}`)];
};

/** Short human-readable summary of the kinds of problems found. */
const reasons = (source, formatted, a, b, options) => {
  const found = [];
  const count = (s, ch) => s.split(ch).length - 1;
  const eol = (s) => (s.includes('\r\n') ? 'CRLF' : s.includes('\n') ? 'LF' : null);
  const squash = (s) => s.replace(/\s+/g, '');

  if (options.singleQuote && count(source, '"') > count(formatted, '"')) found.push('double quotes → single quotes (singleQuote: true)');
  if (!options.singleQuote && count(source, "'") > count(formatted, "'")) found.push('single quotes → double quotes');
  if (a.length !== b.length) found.push(`line breaks (${a.length} → ${b.length} lines, printWidth: ${options.printWidth ?? 80})`);
  if (a.some((l) => /[ \t]+$/.test(l))) found.push('trailing whitespace');
  if (a.some((l) => /^\t/.test(l)) && !options.useTabs) found.push('tab indentation (expected spaces)');
  if (eol(source) && eol(formatted) && eol(source) !== eol(formatted)) found.push(`line endings (${eol(source)} → ${eol(formatted)})`);
  if (!source.endsWith('\n') && formatted.endsWith('\n')) found.push('missing final newline');

  // anything beyond quotes and whitespace (semicolons, trailing commas, parentheses, ...)
  if (squash(source).replace(/["']/g, '') !== squash(formatted).replace(/["']/g, '')) found.push('other syntax formatting (see diff)');

  return found.join('; ') || 'formatting';
};

const globs = process.argv.slice(2);
const files = listDifferent(globs.length ? globs : [DEFAULT_GLOB]);

for (const file of files) {
  const source = await readFile(file, 'utf8');
  const options = (await prettier.resolveConfig(file)) ?? {};
  const formatted = await prettier.format(source, { ...options, filepath: file });
  const a = source.split(/\r?\n/);
  const b = formatted.split(/\r?\n/);

  console.log(`\n${red('✖')} ${file}  ${dim(`— ${reasons(source, formatted, a, b, options)}`)}`);
  const lines = a.length > MAX_DIFF_LINES || b.length > MAX_DIFF_LINES ? firstDifference(a, b) : diffLines(a, b);
  console.log(lines.join('\n'));
}

if (files.length) {
  console.log(`\n${red(`${files.length} file(s) not formatted.`)} Run ${cyan('npm run format:write')} to fix.`);
  process.exit(1);
}
console.log(green('All matched files use Prettier code style!'));
