import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {tool} from '../src/js/tool.mjs';
import {ISSUE, compareLocales, flatten, findTargets, loadLocale, placeholders, runCheck} from '../src/cli/core.mjs';

const run = promisify(execFile);
const cli = fileURLToPath(new URL('../cli.mjs', import.meta.url));
const cliRun = async (...args) => {
  try { const r = await run(process.execPath, [cli, ...args]); return {code: 0, ...r}; }
  catch (e) { return {code: e.code, stdout: e.stdout, stderr: e.stderr}; }
};

async function locales(files) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'locale-check-'));
  for (const [name, content] of Object.entries(files)) await writeFile(path.join(dir, name), typeof content === 'string' ? content : JSON.stringify(content));
  return {dir, file: name => path.join(dir, name), cleanup: () => rm(dir, {recursive: true, force: true})};
}
const EN = {hello: 'Hello {name}', nav: {home: 'Home', back: 'Back'}, count: 'Total: %d'};

test('flatten joins nested keys; placeholders are sorted and ICU is rejected', () => {
  assert.deepEqual([...flatten({a: {b: 'x'}, c: 'y'}).keys()], ['a.b', 'c']);
  assert.deepEqual(placeholders('{b} {{a}} %s %1$d {a}'), ['%1$d', '%s', 'a', 'a', 'b']);
  assert.throws(() => placeholders('{n, plural, one {x} other {y}}'), /ICU/);
  assert.throws(() => flatten({'a.b': 'x'}), /Dots/);
  assert.throws(() => flatten({a: []}), /string/);
});

test('compareLocales reports missing, placeholder, extra and (optionally) empty, with details', () => {
  const source = flatten(EN);
  const target = flatten({hello: 'Salut {user}', nav: {home: ''}, count: 'Total: %d', old: 'x'});
  assert.deepEqual(compareLocales(source, target), [
    {key: 'hello', type: ISSUE.PLACEHOLDERS, expected: ['name'], found: ['user']},
    {key: 'nav.back', type: ISSUE.MISSING},
    {key: 'old', type: ISSUE.EXTRA}]);
  assert.deepEqual(compareLocales(source, target, {checkEmpty: true, ignoreExtra: true}).map(i => [i.key, i.type]),
    [['hello', 'placeholders'], ['nav.home', 'empty'], ['nav.back', 'missing']]);
});

test('The CLI core agrees with the browser tool on the same files', async () => {
  const target = {hello: 'Hi {user}', nav: {home: 'Casa'}, extra: 'Y'};
  const web = await tool.run({source: JSON.stringify(EN), target: JSON.stringify(target)});
  const map = {'Нет перевода': ISSUE.MISSING, 'Лишний ключ': ISSUE.EXTRA, 'Не совпадают плейсхолдеры': ISSUE.PLACEHOLDERS};
  const mine = compareLocales(flatten(EN), flatten(target));
  assert.deepEqual(new Set(web.table.rows.map(([key, text]) => key + ':' + map[text])), new Set(mine.map(i => i.key + ':' + i.type)));
});

test('runCheck groups results per file and keeps going after a broken file', async () => {
  const l = await locales({'en.json': EN, 'fr.json': {hello: 'Salut {name}', nav: {home: 'Accueil', back: 'Retour'}, count: 'Total : %d'},
    'de.json': {hello: 'Hallo {user}', nav: {home: 'Start'}, count: 'Summe: %d'}, 'xx.json': '{not json', 'icu.json': {a: '{n, plural, one {x} other {y}}'}});
  try {
    const report = await runCheck(l.file('en.json'), ['fr.json', 'de.json', 'xx.json', 'icu.json'].map(l.file));
    assert.deepEqual(report.files.map(f => [path.basename(f.file), f.issues.length, Boolean(f.error)]),
      [['fr.json', 0, false], ['de.json', 2, false], ['xx.json', 0, true], ['icu.json', 0, true]]);
    assert.match(report.files[2].error, /not valid JSON/);
    assert.match(report.files[3].error, /a: ICU/);
    assert.deepEqual(report.summary, {files: 4, withIssues: 1, errors: 2, issues: 2});
    await assert.rejects(loadLocale(l.file('missing.json')), /cannot read/);
  } finally { await l.cleanup(); }
});

test('findTargets accepts "en" or "en.json" and ignores non-JSON files', async () => {
  const l = await locales({'en.json': EN, 'fr.json': EN, 'notes.txt': 'x'});
  try {
    for (const base of ['en', 'en.json']) {
      const r = await findTargets(l.dir, base);
      assert.equal(path.basename(r.source), 'en.json');
      assert.deepEqual(r.targets.map(f => path.basename(f)), ['fr.json']);
    }
    await assert.rejects(findTargets(l.dir, 'pl'), /base file not found/);
  } finally { await l.cleanup(); }
});

test('CLI exit codes: 0 clean, 1 problems, 2 errors; text, json and github formats', async () => {
  const l = await locales({'en.json': EN, 'ok.json': EN, 'bad.json': {hello: 'Salut {user}', nav: {home: 'x'}, count: 'Total: %d'}, 'broken.json': '[1]'});
  try {
    const clean = await cliRun('check', l.file('en.json'), l.file('ok.json'));
    assert.equal(clean.code, 0, clean.stderr);
    assert.match(clean.stdout, /1 file\(s\).*0 with problems/);

    const text = await cliRun('check', l.file('en.json'), l.file('bad.json'));
    assert.equal(text.code, 1);
    assert.match(text.stdout, /bad\.json — 2 issue\(s\)/);
    assert.match(text.stdout, /PLACEHOLDERS hello +expected: name; found: user/);
    assert.match(text.stdout, /MISSING +nav\.back/);

    const json = await cliRun('check', l.file('en.json'), l.file('bad.json'), '--format', 'json');
    assert.equal(json.code, 1);
    assert.equal(JSON.parse(json.stdout).summary.issues, 2);

    const gh = await cliRun('check', '--dir', l.dir, '--base', 'en', '--format', 'github');
    assert.equal(gh.code, 2); // broken.json is not an object
    assert.match(gh.stdout, /::error file=.*bad\.json::Missing translation: nav\.back/);
    assert.match(gh.stdout, /::error file=.*broken\.json::.*JSON root must be an object/);

    assert.equal((await cliRun('check', l.file('en.json'))).code, 2);
    assert.equal((await cliRun('check', '--dir', l.dir)).code, 2);
    assert.equal((await cliRun('check', l.file('en.json'), l.file('ok.json'), '--format', 'xml')).code, 2);
    assert.equal((await cliRun('frobnicate')).code, 2);
    assert.equal((await cliRun('help')).code, 0);
  } finally { await l.cleanup(); }
});
