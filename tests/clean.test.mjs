import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {access, mkdir, mkdtemp, rm, symlink, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {applyCleanup, findJunk} from '../scripts/clean.mjs';

const exists = p => access(p).then(() => true, () => false);

async function project() {
  const root = await mkdtemp(path.join(os.tmpdir(), 'project-clean-'));
  execFileSync('git', ['init', '-q', root]);
  const put = async (rel, text = 'x') => { const f = path.join(root, rel); await mkdir(path.dirname(f), {recursive: true}); await writeFile(f, text); };
  await put('src/app.mjs', 'keep'); await put('README.md', 'keep');
  await put('node_modules/pkg/index.js'); await put('runtime/state.json'); await put('debug.log'); await put('src/trace.log'); await put('Thumbs.db'); await put('desktop.ini');
  await put('node_modules/tracked.txt', 'tracked');
  execFileSync('git', ['-C', root, 'add', 'src/app.mjs', 'README.md', 'node_modules/tracked.txt']);
  return {root, cleanup: () => rm(root, {recursive: true, force: true})};
}

test('Dry run lists junk and deletes nothing; runtime/ and tracked files are not listed for removal', async () => {
  const p = await project();
  try {
    const found = await findJunk(p.root);
    assert.deepEqual(found.remove.map(f => f.path).sort(), ['Thumbs.db', 'debug.log', 'node_modules/pkg/index.js', 'src/trace.log']);
    assert.deepEqual(found.keptTracked, ['node_modules/tracked.txt']);
    assert.ok(await exists(path.join(p.root, 'debug.log')));
    assert.ok((await findJunk(p.root, {runtime: true})).remove.some(f => f.path === 'runtime/state.json'));
  } finally { await p.cleanup(); }
});

test('Apply removes junk, keeps tracked files, sources, runtime/ and desktop.ini unless asked', async () => {
  const p = await project();
  try {
    await applyCleanup(p.root, await findJunk(p.root));
    for (const gone of ['debug.log', 'node_modules/pkg', 'src/trace.log']) assert.equal(await exists(path.join(p.root, gone)), false, gone);
    for (const keep of ['src/app.mjs', 'README.md', 'node_modules/tracked.txt', 'runtime/state.json', 'desktop.ini', '.git']) assert.ok(await exists(path.join(p.root, keep)), keep);
    assert.deepEqual((await findJunk(p.root, {folderIcons: true})).remove.map(f => f.path), ['desktop.ini']);
  } finally { await p.cleanup(); }
});

test('Symbolic links inside junk folders are skipped, never followed', async (t) => {
  const p = await project();
  try {
    try { await symlink(p.root, path.join(p.root, 'node_modules', 'loop')); } catch { t.skip('symlinks are not permitted here'); return; }
    const found = await findJunk(p.root);
    assert.deepEqual(found.skippedLinks, ['node_modules/loop']);
    assert.ok(!found.remove.some(f => f.path.startsWith('node_modules/loop')));
  } finally { await p.cleanup(); }
});
