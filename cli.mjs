#!/usr/bin/env node
// Locale Check command line: compare translation JSON files with a source file, for scripts and CI.
// Reads files only; never writes or changes anything.
import path from 'node:path';
import {parseArgs} from 'node:util';
import {ISSUE, LocaleError, findTargets, runCheck} from './src/cli/core.mjs';

const HELP = `Locale Check — missing keys and placeholder mismatches in translation JSON

Usage:
  locale-check check <source.json> <target.json>... [options]
  locale-check check --dir <folder> --base <name> [options]
  locale-check help

The source file is the reference (for example en.json); every target is compared with it.
With --dir, all other *.json files in the folder are the targets.

Options:
  --dir FOLDER      Folder with locale files.
  --base NAME       Source file inside --dir ("en" or "en.json").
  --format FORMAT   text (default), json, or github (CI annotations: ::error file=...).
  --check-empty     Also report translations that are empty while the source is not.
  --ignore-extra    Do not report keys that exist only in the translation.

Reported per file: missing keys, extra keys, placeholder mismatches ({name}, {{name}}, %s, %1$s).
Exit codes: 0 no problems, 1 problems found, 2 usage error or unreadable/invalid file.
Nested JSON of strings only. ICU plural/select is not supported. This does not judge translation quality.`;

const options = {
  dir: {type: 'string', short: 'd'},
  base: {type: 'string', short: 'b'},
  format: {type: 'string', short: 'f', default: 'text'},
  'check-empty': {type: 'boolean'},
  'ignore-extra': {type: 'boolean'},
  help: {type: 'boolean', short: 'h'},
};
const LABEL = {[ISSUE.MISSING]: 'MISSING     ', [ISSUE.EXTRA]: 'EXTRA       ', [ISSUE.PLACEHOLDERS]: 'PLACEHOLDERS', [ISSUE.EMPTY]: 'EMPTY       '};
const TEXT = {[ISSUE.MISSING]: 'Missing translation', [ISSUE.EXTRA]: 'Key not in source', [ISSUE.PLACEHOLDERS]: 'Placeholders differ', [ISSUE.EMPTY]: 'Empty translation'};
const list = tokens => tokens.length ? tokens.join(', ') : 'none';
const detail = issue => issue.type === ISSUE.PLACEHOLDERS ? `expected: ${list(issue.expected)}; found: ${list(issue.found)}` : '';
const escapeData = s => s.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
const escapeProperty = s => escapeData(s).replace(/:/g, '%3A').replace(/,/g, '%2C');

function printText(report) {
  for (const f of report.files) {
    if (f.error) { console.log(`${f.file} — ERROR\n  ${f.error}`); continue; }
    if (!f.issues.length) continue;
    console.log(`${f.file} — ${f.issues.length} issue(s)`);
    for (const issue of f.issues) console.log(`  ${LABEL[issue.type]} ${issue.key}${detail(issue) ? '  ' + detail(issue) : ''}`);
  }
  const s = report.summary;
  console.log(`Checked ${s.files} file(s) against ${report.source.file} (${report.source.keys} keys): ${s.withIssues} with problems, ${s.errors} unreadable, ${s.issues} issue(s) in total.`);
}

function printGithub(report) {
  for (const f of report.files) {
    if (f.error) console.log(`::error file=${escapeProperty(f.file)}::${escapeData(f.error)}`);
    for (const issue of f.issues) {
      const extra = detail(issue);
      console.log(`::error file=${escapeProperty(f.file)}::${escapeData(`${TEXT[issue.type]}: ${issue.key}${extra ? ' (' + extra + ')' : ''}`)}`);
    }
  }
}

async function main(argv) {
  const {values, positionals} = parseArgs({args: argv, options, allowPositionals: true});
  const [command = 'help', ...rest] = positionals;
  if (values.help || command === 'help') { console.log(HELP); return 0; }
  if (command !== 'check') throw new UsageError(`unknown command "${command}"`);
  if (!['text', 'json', 'github'].includes(values.format)) throw new UsageError(`unknown format "${values.format}"`);

  let sourceFile, targetFiles;
  if (values.dir) {
    if (!values.base || rest.length) throw new UsageError('with --dir use --base NAME and no file arguments');
    ({source: sourceFile, targets: targetFiles} = await findTargets(values.dir, values.base));
    if (!targetFiles.length) throw new UsageError(`${values.dir}: no translation files besides the base file`);
  } else {
    if (rest.length < 2) throw new UsageError('check needs a source file and at least one target file');
    [sourceFile, ...targetFiles] = rest;
  }

  const report = await runCheck(sourceFile, targetFiles, {checkEmpty: values['check-empty'], ignoreExtra: values['ignore-extra']});
  if (values.format === 'json') console.log(JSON.stringify(report, null, 2));
  else if (values.format === 'github') printGithub(report);
  else printText(report);
  if (values.format !== 'text') console.error(`locale-check: ${report.summary.issues} issue(s), ${report.summary.errors} unreadable file(s) in ${report.summary.files} file(s) against ${path.basename(sourceFile)}`);
  return report.summary.errors ? 2 : report.summary.issues ? 1 : 0;
}

class UsageError extends Error {}

main(process.argv.slice(2)).then(code => { process.exitCode = code; }, error => {
  console.error(`locale-check: ${error.message}`);
  if (error instanceof UsageError || error.code?.startsWith('ERR_PARSE_ARGS')) console.error('Run "locale-check help" for usage.');
  process.exitCode = 2;
});
