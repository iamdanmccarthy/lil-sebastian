// Recent captures: the last few annotated images, kept on disk so they can be
// dragged out of the menu bar into any app. Plain fs, no Electron, so it can be tested.

const fs = require('fs');
const path = require('path');

const MAX_RECENTS = 10;
const NAME_RE = /^Lil Sebastian \d{4}-\d{2}-\d{2} at \d{2}\.\d{2}\.\d{2}( \d+)?\.png$/;

const pad = (n) => String(n).padStart(2, '0');

// "Lil Sebastian 2026-12-18 at 14.03.22.png": a readable name, because it is the
// file name the receiving app shows after a drop.
function fileNameFor(date) {
  const d = date;
  return `Lil Sebastian ${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} at ${pad(d.getHours())}.${pad(d.getMinutes())}.${pad(d.getSeconds())}.png`;
}

// Newest first. Only files this module wrote; anything else in the folder is ignored.
function listRecents(dir) {
  let names;
  try { names = fs.readdirSync(dir); } catch { return []; }
  return names
    .filter((n) => NAME_RE.test(n))
    .map((n) => {
      const file = path.join(dir, n);
      try { return { name: n, file, mtimeMs: fs.statSync(file).mtimeMs }; } catch { return null; }
    })
    .filter(Boolean)
    .sort((a, b) => b.mtimeMs - a.mtimeMs || b.name.localeCompare(a.name));
}

// Writes the PNG, then drops the oldest beyond `max`. Returns the new file's path.
function addRecent(dir, png, { max = MAX_RECENTS, now = new Date() } = {}) {
  if (!Buffer.isBuffer(png) || png.length === 0) throw new Error('addRecent: empty image');
  fs.mkdirSync(dir, { recursive: true });
  const base = fileNameFor(now);
  let name = base;
  for (let i = 2; fs.existsSync(path.join(dir, name)); i++) name = base.replace(/\.png$/, ` ${i}.png`);
  const file = path.join(dir, name);
  fs.writeFileSync(file, png);
  // Same-second captures get the same mtime on some filesystems; make order explicit.
  const t = now.getTime() / 1000;
  fs.utimesSync(file, t, t);
  for (const old of listRecents(dir).slice(max)) fs.rmSync(old.file, { force: true });
  return file;
}

// Resolves a name from the renderer to a file inside `dir`, or null.
// The renderer only ever sends names it got from listRecents; anything else is refused.
function resolveRecent(dir, name) {
  if (typeof name !== 'string' || !NAME_RE.test(name) || name !== path.basename(name)) return null;
  const file = path.join(dir, name);
  return fs.existsSync(file) ? file : null;
}

function removeRecent(dir, name) {
  const file = resolveRecent(dir, name);
  if (!file) return false;
  fs.rmSync(file, { force: true });
  return true;
}

function clearRecents(dir) {
  for (const r of listRecents(dir)) fs.rmSync(r.file, { force: true });
}

module.exports = { MAX_RECENTS, fileNameFor, listRecents, addRecent, resolveRecent, removeRecent, clearRecents };
