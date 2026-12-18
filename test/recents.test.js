const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const R = require('../recents');

const PNG = Buffer.from('89504e470d0a1a0a', 'hex'); // just the PNG signature; content isn't parsed
let dir;
beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-recents-')); });

const at = (s) => new Date(2026, 11, 18, 14, 3, s);

test('fileNameFor gives a readable, zero-padded name', () => {
  assert.equal(R.fileNameFor(new Date(2026, 0, 5, 9, 4, 7)), 'Lil Sebastian 2026-01-05 at 09.04.07.png');
});

test('listRecents on a missing folder returns an empty list', () => {
  assert.deepEqual(R.listRecents(path.join(dir, 'nope')), []);
});

test('addRecent creates the folder and writes the bytes', () => {
  const sub = path.join(dir, 'recents');
  const file = R.addRecent(sub, PNG, { now: at(1) });
  assert.equal(path.basename(file), 'Lil Sebastian 2026-12-18 at 14.03.01.png');
  assert.deepEqual(fs.readFileSync(file), PNG);
});

test('listRecents is newest first', () => {
  R.addRecent(dir, PNG, { now: at(1) });
  R.addRecent(dir, PNG, { now: at(3) });
  R.addRecent(dir, PNG, { now: at(2) });
  assert.deepEqual(R.listRecents(dir).map((r) => r.name.slice(-6)), ['03.png', '02.png', '01.png']);
});

test('two captures in the same second both survive with distinct names', () => {
  const a = R.addRecent(dir, PNG, { now: at(5) });
  const b = R.addRecent(dir, PNG, { now: at(5) });
  const c = R.addRecent(dir, PNG, { now: at(5) });
  assert.notEqual(a, b);
  assert.match(path.basename(b), / 2\.png$/);
  assert.match(path.basename(c), / 3\.png$/);
  assert.equal(R.listRecents(dir).length, 3);
});

test('addRecent keeps only the newest `max`', () => {
  for (let s = 0; s < 6; s++) R.addRecent(dir, PNG, { now: at(s), max: 4 });
  const names = R.listRecents(dir).map((r) => r.name);
  assert.equal(names.length, 4);
  assert.ok(names[0].endsWith('05.png'));
  assert.ok(names[3].endsWith('02.png'));
  assert.equal(fs.readdirSync(dir).length, 4, 'pruned files are deleted from disk');
});

test('default max is 10', () => {
  for (let s = 0; s < 12; s++) R.addRecent(dir, PNG, { now: at(s) });
  assert.equal(R.listRecents(dir).length, R.MAX_RECENTS);
  assert.equal(R.MAX_RECENTS, 10);
});

test('addRecent refuses an empty or non-buffer image', () => {
  assert.throws(() => R.addRecent(dir, Buffer.alloc(0)), /empty/);
  assert.throws(() => R.addRecent(dir, 'not a buffer'), /empty/);
  assert.equal(R.listRecents(dir).length, 0);
});

test('listRecents ignores files it did not write, and pruning never deletes them', () => {
  fs.writeFileSync(path.join(dir, 'notes.txt'), 'keep me');
  fs.writeFileSync(path.join(dir, 'Lil Sebastian.png'), 'keep me');
  for (let s = 0; s < 3; s++) R.addRecent(dir, PNG, { now: at(s), max: 1 });
  assert.equal(R.listRecents(dir).length, 1);
  assert.ok(fs.existsSync(path.join(dir, 'notes.txt')));
  assert.ok(fs.existsSync(path.join(dir, 'Lil Sebastian.png')));
});

test('resolveRecent returns the path for a real recent', () => {
  const file = R.addRecent(dir, PNG, { now: at(1) });
  assert.equal(R.resolveRecent(dir, path.basename(file)), file);
});

test('resolveRecent refuses path traversal, foreign names, missing files and non-strings', () => {
  R.addRecent(dir, PNG, { now: at(1) });
  for (const bad of [
    '../Lil Sebastian 2026-12-18 at 14.03.01.png',
    'sub/Lil Sebastian 2026-12-18 at 14.03.01.png',
    '/etc/passwd',
    'notes.txt',
    'Lil Sebastian 2026-12-18 at 14.03.09.png', // well-formed but not on disk
    '', null, undefined, 42, {},
  ]) assert.equal(R.resolveRecent(dir, bad), null, String(bad));
});

test('removeRecent deletes one and reports whether it did', () => {
  const a = R.addRecent(dir, PNG, { now: at(1) });
  R.addRecent(dir, PNG, { now: at(2) });
  assert.equal(R.removeRecent(dir, path.basename(a)), true);
  assert.equal(fs.existsSync(a), false);
  assert.equal(R.listRecents(dir).length, 1);
  assert.equal(R.removeRecent(dir, path.basename(a)), false, 'second delete is a no-op');
  assert.equal(R.removeRecent(dir, '../x.png'), false);
});

test('clearRecents removes all recents but nothing else', () => {
  fs.writeFileSync(path.join(dir, 'notes.txt'), 'keep me');
  for (let s = 0; s < 3; s++) R.addRecent(dir, PNG, { now: at(s) });
  R.clearRecents(dir);
  assert.deepEqual(R.listRecents(dir), []);
  assert.ok(fs.existsSync(path.join(dir, 'notes.txt')));
});

test('clearRecents on a missing folder does not throw', () => {
  assert.doesNotThrow(() => R.clearRecents(path.join(dir, 'nope')));
});
