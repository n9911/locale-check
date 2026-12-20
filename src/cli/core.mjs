// Locale Check — command-line core. No dependencies; Node.js 22+.
// Semantics match the browser tool: nested JSON of strings, keys joined with ".",
// placeholders {name}, {{name}}, %s %d %i %f, %1$s; ICU plural/select is rejected.
import {readdir, readFile} from 'node:fs/promises';
import path from 'node:path';

export class LocaleError extends Error {}

export const ISSUE = Object.freeze({MISSING: 'missing', EXTRA: 'extra', PLACEHOLDERS: 'placeholders', EMPTY: 'empty'});

export function flatten(value, prefix = '', out = new Map()) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new LocaleError('JSON root must be an object');
  for (const [key, child] of Object.entries(value)) {
    const full = prefix ? prefix + '.' + key : key;
    if (key.includes('.')) throw new LocaleError(`Dots in keys are not supported: ${key}`);
    if (child && typeof child === 'object' && !Array.isArray(child)) flatten(child, full, out);
    else if (typeof child === 'string') out.set(full, child);
    else throw new LocaleError(`Value must be a string: ${full}`);
  }
  return out;
}

/** Sorted placeholder tokens of a message; throws on unsupported ICU plural/select. */
export function placeholders(message) {
  if (/\{[^{}]*,\s*(?:plural|select|selectordinal)\s*,/.test(message)) throw new LocaleError('ICU plural/select is not supported');
  return [...message.matchAll(/\{\{?\s*([\w.]+)\s*\}?\}|%(?:\d+\$)?[sdif]/g)].map(m => m[1] || m[0]).sort();
}

/** Reads one locale file into a Map of flattened keys. Errors name the file (and key when known). */
export async function loadLocale(file) {
  let text;
  try { text = await readFile(file, 'utf8'); } catch (error) { throw new LocaleError(`${file}: cannot read (${error.code ?? error.message})`); }
  let data;
  try { data = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { throw new LocaleError(`${file}: not valid JSON`); }
  let keys;
  try { keys = flatten(data); } catch (error) { throw new LocaleError(`${file}: ${error.message}`); }
  for (const [key, value] of keys) {
    try { placeholders(value); } catch (error) { throw new LocaleError(`${file}: ${key}: ${error.message}`); }
  }
  return keys;
}

/** Compares a translation with the source. Issue order: source order first, then extra keys. */
export function compareLocales(source, target, {checkEmpty = false, ignoreExtra = false} = {}) {
  const issues = [];
  for (const [key, text] of source) {
    if (!target.has(key)) { issues.push({key, type: ISSUE.MISSING}); continue; }
    const translated = target.get(key);
    const expected = placeholders(text);
    const found = placeholders(translated);
    if (expected.join('|') !== found.join('|')) issues.push({key, type: ISSUE.PLACEHOLDERS, expected, found});
    else if (checkEmpty && text.trim() && !translated.trim()) issues.push({key, type: ISSUE.EMPTY});
  }
  if (!ignoreExtra) for (const key of target.keys()) if (!source.has(key)) issues.push({key, type: ISSUE.EXTRA});
  return issues;
}

/** Lists *.json files in a folder (not recursive), excluding the base file. `base` may be "en" or "en.json". */
export async function findTargets(dir, base) {
  const baseName = base.endsWith('.json') ? base : base + '.json';
  const names = (await readdir(dir)).filter(name => name.endsWith('.json')).sort();
  if (!names.includes(baseName)) throw new LocaleError(`${path.join(dir, baseName)}: base file not found`);
  return {source: path.join(dir, baseName), targets: names.filter(name => name !== baseName).map(name => path.join(dir, name))};
}

/** Checks every target against the source. A broken target is reported and the rest are still checked. */
export async function runCheck(sourceFile, targetFiles, options = {}) {
  const source = await loadLocale(sourceFile);
  const files = [];
  for (const file of targetFiles) {
    try {
      const target = await loadLocale(file);
      files.push({file, keys: target.size, issues: compareLocales(source, target, options)});
    } catch (error) {
      if (!(error instanceof LocaleError)) throw error;
      files.push({file, keys: 0, issues: [], error: error.message});
    }
  }
  const withIssues = files.filter(f => f.issues.length).length;
  const errors = files.filter(f => f.error).length;
  return {
    source: {file: sourceFile, keys: source.size},
    files,
    summary: {files: files.length, withIssues, errors, issues: files.reduce((n, f) => n + f.issues.length, 0)},
  };
}
