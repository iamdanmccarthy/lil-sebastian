// Lil Sebastian: menu bar app.
// Hotkey -> native macOS region capture -> annotate -> copy to clipboard.

const { app, BrowserWindow, Tray, Menu, Notification, globalShortcut, ipcMain, dialog, clipboard, ClipboardItem, nativeImage, screen, systemPreferences } = require('electron');
const { execFile, execFileSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

const DEFAULT_HOTKEY = 'Command+Shift+2';
const TOOLBAR_H = 64;
const CONFIG = () => path.join(app.getPath('userData'), 'config.json');

// "Send to" targets. paste: the keystroke that pastes an image there.
// Terminals need Ctrl+V: Claude Code reads images that way, and Cmd+V drops them.
const TARGETS = [
  { id: 'com.anthropic.claudefordesktop', name: 'Claude', paste: 'cmd' },
  { id: 'com.mitchellh.ghostty', name: 'Claude Code in Ghostty', short: 'Ghostty', paste: 'ctrl' },
  { id: 'com.cmuxterm.app', name: 'Claude Code in cmux', short: 'cmux', paste: 'ctrl' },
  { id: 'com.googlecode.iterm2', name: 'Claude Code in iTerm2', short: 'iTerm2', paste: 'ctrl' },
  { id: 'com.apple.Terminal', name: 'Claude Code in Terminal', short: 'Terminal', paste: 'ctrl' },
  { id: 'dev.warp.Warp-Stable', name: 'Claude Code in Warp', short: 'Warp', paste: 'ctrl' },
  { id: 'com.anysphere.sand', name: 'Grok Bot', paste: 'cmd' },
  { id: 'com.openai.chat', name: 'ChatGPT', paste: 'cmd' },
  { id: 'com.openai.codex', name: 'ChatGPT', paste: 'cmd' },
  { id: 'com.tinyspeck.slackmacgap', name: 'Slack', paste: 'cmd' },
];

let tray = null;
let hotkey = null;
let hotkeyWin = null;
let lastSaveDir = null; // remembered for the next Save this session

// ---------- settings ----------
function readConfig() {
  try { return JSON.parse(fs.readFileSync(CONFIG(), 'utf8')); } catch { return null; }
}
function writeConfig(cfg) {
  fs.mkdirSync(path.dirname(CONFIG()), { recursive: true });
  fs.writeFileSync(CONFIG(), JSON.stringify(cfg, null, 2));
}

// Readable form, e.g. Control+Command+num1 -> ⌃⌘ Keypad 1
function prettyHotkey(accel) {
  const sym = { Control: '⌃', Ctrl: '⌃', Alt: '⌥', Option: '⌥', Shift: '⇧', Command: '⌘', Cmd: '⌘', CommandOrControl: '⌘' };
  const parts = accel.split('+');
  const key = parts.pop();
  const mods = parts.map((m) => sym[m] || m).join('');
  const k = /^num\d$/.test(key) ? `Keypad ${key.slice(3)}` : key;
  return `${mods} ${k}`;
}

// ---------- send to ----------
let installedCache = null;
function installedTargets() {
  if (installedCache) return installedCache;
  const seen = new Set();
  installedCache = TARGETS.filter((t) => {
    if (seen.has(t.name)) return false;
    let found = '';
    try { found = execFileSync('/usr/bin/mdfind', [`kMDItemCFBundleIdentifier == "${t.id}"`], { encoding: 'utf8', timeout: 3000 }).trim(); } catch {}
    if (found) seen.add(t.name);
    return !!found;
  });
  return installedCache;
}

function currentTarget() {
  const cfg = readConfig() || {};
  const all = [...installedTargets(), ...(cfg.customApp ? [cfg.customApp] : [])];
  return all.find((t) => t.id === cfg.sendTo) || all[0] || null;
}

function setTarget(t) {
  writeConfig({ ...(readConfig() || {}), sendTo: t.id });
  buildTray();
}

async function pickOtherApp() {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: 'Send to which app?', defaultPath: '/Applications', properties: ['openFile'],
    filters: [{ name: 'Applications', extensions: ['app'] }],
  });
  if (canceled || !filePaths[0]) return;
  const plist = path.join(filePaths[0], 'Contents', 'Info.plist');
  let id = '';
  try { id = execFileSync('/usr/bin/defaults', ['read', plist, 'CFBundleIdentifier'], { encoding: 'utf8' }).trim(); } catch {}
  if (!id) return dialog.showErrorBox('Lil Sebastian', 'That does not look like an app.');
  const name = path.basename(filePaths[0], '.app');
  const custom = { id, name, paste: 'cmd' };
  writeConfig({ ...(readConfig() || {}), customApp: custom, sendTo: id });
  buildTray();
}

const osa = (script) => new Promise((resolve) => {
  execFile('/usr/bin/osascript', ['-e', script], { timeout: 4000 }, (err, out) => resolve(err ? null : out.trim()));
});

async function sendTo(target, dataURL) {
  await copyPNG(dataURL);
  execFile('/usr/bin/open', ['-b', target.id]);

  // Wait for it to come to the front, so the paste can't land in the wrong app.
  let front = null;
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 100));
    front = await osa('tell application "System Events" to get bundle identifier of first application process whose frontmost is true');
    if (front === target.id) break;
  }
  if (front === null) return notify('Copied. To paste for you, allow Lil Sebastian to control System Events in System Settings → Privacy & Security → Automation.');
  if (front !== target.id) return notify(`Copied. ${target.name} didn't come to the front, so paste it yourself.`);

  await new Promise((r) => setTimeout(r, 250)); // let its text box take focus
  const mod = target.paste === 'ctrl' ? 'control down' : 'command down';
  const ok = await osa(`tell application "System Events" to keystroke "v" using {${mod}}`);
  if (ok === null) {
    systemPreferences.isTrustedAccessibilityClient(true); // opens the macOS prompt
    notify(`Copied. Turn on Accessibility for Lil Sebastian so it can paste into ${target.name} for you.`);
  }
}

function notify(body) {
  if (Notification.isSupported()) new Notification({ title: 'Lil Sebastian', body, silent: true }).show();
}

function applyHotkey(accel) {
  globalShortcut.unregisterAll();
  let ok = false;
  try { ok = globalShortcut.register(accel, capture); } catch { ok = false; }
  if (!ok) {
    if (hotkey && hotkey !== accel) globalShortcut.register(hotkey, capture); // restore the old one
    return false;
  }
  hotkey = accel;
  buildTray();
  return true;
}

function openHotkeyWindow(firstRun = false) {
  if (hotkeyWin) return hotkeyWin.focus();
  globalShortcut.unregisterAll(); // so pressing the current hotkey records it instead of firing
  hotkeyWin = new BrowserWindow({
    width: 420, height: 260, resizable: false, minimizable: false, maximizable: false,
    titleBarStyle: 'hiddenInset', backgroundColor: '#1c1c1e', show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false },
  });
  hotkeyWin.loadFile(path.join(__dirname, 'hotkey', 'hotkey.html'), { query: { firstRun: firstRun ? '1' : '' } });
  hotkeyWin.once('ready-to-show', () => { app.focus({ steal: true }); hotkeyWin.show(); });
  hotkeyWin.on('closed', () => {
    hotkeyWin = null;
    if (!readConfig()) writeConfig({ hotkey }); // closing the first-run window keeps the default
    applyHotkey(hotkey);
  });
}

function sendToMenu() {
  const cfg = readConfig() || {};
  const cur = currentTarget();
  const items = installedTargets().map((t) => ({
    label: t.name, type: 'radio', checked: !!cur && cur.id === t.id, click: () => setTarget(t),
  }));
  if (cfg.customApp && !installedTargets().some((t) => t.id === cfg.customApp.id)) {
    items.push({ label: cfg.customApp.name, type: 'radio', checked: !!cur && cur.id === cfg.customApp.id, click: () => setTarget(cfg.customApp) });
  }
  if (items.length) items.push({ type: 'separator' });
  items.push({ label: 'Other App…', click: pickOtherApp });
  return items;
}

function buildTray() {
  if (!tray) {
    // *Template.png lets macOS tint it for light and dark menu bars.
    tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'assets', 'trayTemplate.png')));
    tray.setToolTip('Lil Sebastian');
  }
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: `Capture   ${prettyHotkey(hotkey)}`, click: capture },
    { label: 'Change Hotkey…', click: () => openHotkeyWindow(false) },
    { label: 'Send To', submenu: sendToMenu() },
    { type: 'separator' },
    {
      label: 'Open at Login',
      type: 'checkbox',
      checked: app.getLoginItemSettings().openAtLogin,
      click: (item) => app.setLoginItemSettings({ openAtLogin: item.checked }),
    },
    { label: 'Quit', click: () => app.quit() },
  ]));
}
const captures = new Map(); // webContents.id -> { file, dataURL, width, height, scale }

function capture() {
  console.log(`[${new Date().toISOString()}] hotkey fired`);
  const file = path.join(os.tmpdir(), `annotate-${Date.now()}.png`);
  const cursor = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursor);

  // -i interactive region/window select, -x no sound. Esc leaves no file.
  // Short delay so the hotkey's own keys are released before the crosshair starts.
  setTimeout(() => {
    const t0 = Date.now();
    execFile('/usr/sbin/screencapture', ['-i', '-x', file], (err, _out, stderr) => {
      const made = fs.existsSync(file);
      console.log(`screencapture done in ${Date.now() - t0}ms, file=${made}${err ? ` err=${err.code}` : ''}${stderr ? ` stderr=${stderr.trim()}` : ''}`);
      if (made) openEditor(file, display);
    });
  }, 250);
}

function openEditor(file, display) {
  const img = nativeImage.createFromPath(file);
  const px = img.getSize(); // pixel size (2x on Retina)
  if (!px.width || !px.height) return;

  const sf = display.scaleFactor || 1;
  const work = display.workArea;
  const maxW = work.width - 80;
  const maxH = work.height - TOOLBAR_H - 80;

  // k = display px per image px. Start at 1/sf (true size), shrink to fit.
  const k = Math.min(1 / sf, maxW / px.width, maxH / px.height);
  const w = Math.round(px.width * k);
  const h = Math.round(px.height * k);

  const winW = Math.max(w, 760) + 32;
  const winH = h + TOOLBAR_H + 32;

  const win = new BrowserWindow({
    width: winW,
    height: winH,
    x: Math.round(work.x + (work.width - winW) / 2),
    y: Math.round(work.y + (work.height - winH) / 2),
    titleBarStyle: 'hiddenInset',
    backgroundColor: '#1c1c1e',
    resizable: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const id = win.webContents.id;
  captures.set(id, { file, dataURL: img.toDataURL(), width: w, height: h, scale: 1 / k });

  // Forward Cmd+C/Z/S/W to the editor before any menu can claim them.
  win.webContents.on('before-input-event', (event, input) => {
    const key = (input.key || '').toLowerCase();
    if (input.type === 'keyDown' && input.meta && !input.shift && !input.alt && ['c', 'z', 's', 'w', 'enter'].includes(key)) {
      event.preventDefault();
      win.webContents.send('shortcut', key);
    }
  });

  win.loadFile(path.join(__dirname, 'editor', 'editor.html'));
  win.once('ready-to-show', () => {
    app.focus({ steal: true });
    win.show();
    win.focus();
  });
  win.on('closed', () => {
    const c = captures.get(id);
    if (c) fs.rm(c.file, { force: true }, () => {});
    captures.delete(id);
  });
}

// Electron 45+ removed clipboard.writeImage; images go through ClipboardItem.
async function copyPNG(dataURL) {
  const png = Buffer.from(dataURL.split(',')[1], 'base64');
  await clipboard.write([new ClipboardItem({ 'image/png': new Blob([png], { type: 'image/png' }) })]);
  return png;
}

ipcMain.handle('get-capture', (e) => {
  const c = captures.get(e.sender.id);
  const t = currentTarget();
  return c ? { dataURL: c.dataURL, width: c.width, height: c.height, scale: c.scale, sendTo: t ? (t.short || t.name) : null } : null;
});

ipcMain.handle('copy', async (e, dataURL) => {
  await copyPNG(dataURL);
  BrowserWindow.fromWebContents(e.sender)?.close();
  return true;
});

ipcMain.handle('send', async (e, dataURL) => {
  const t = currentTarget();
  if (!t) return false;
  BrowserWindow.fromWebContents(e.sender)?.close();
  app.hide(); // hand focus back so the target can take it
  await sendTo(t, dataURL);
  return true;
});

ipcMain.handle('save', async (e, dataURL) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const name = `Annotated ${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} at ${pad(d.getHours())}.${pad(d.getMinutes())}.${pad(d.getSeconds())}.png`;
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    defaultPath: path.join(lastSaveDir || app.getPath('desktop'), name),
    filters: [{ name: 'PNG Image', extensions: ['png'] }],
  });
  if (canceled || !filePath) return null; // stay in the editor
  fs.writeFileSync(filePath, Buffer.from(dataURL.split(',')[1], 'base64'));
  lastSaveDir = path.dirname(filePath);
  win?.close();
  return filePath;
});

ipcMain.handle('get-hotkey', () => ({ accel: hotkey, pretty: prettyHotkey(hotkey) }));
ipcMain.handle('pretty-hotkey', (_e, accel) => prettyHotkey(accel));

ipcMain.handle('set-hotkey', (e, accel) => {
  if (!applyHotkey(accel)) return { ok: false, error: `${prettyHotkey(accel)} is taken by macOS or another app. Try another.` };
  writeConfig({ ...(readConfig() || {}), hotkey: accel });
  globalShortcut.unregisterAll(); // window is still open; re-registered on close
  return { ok: true, pretty: prettyHotkey(accel) };
});

ipcMain.handle('close', (e) => {
  BrowserWindow.fromWebContents(e.sender)?.close();
});

// Remove captures left behind if the app was force-quit with an editor open.
function cleanupStaleCaptures() {
  const dir = os.tmpdir();
  for (const f of fs.readdirSync(dir)) {
    if (/^annotate-\d+\.png$/.test(f)) fs.rm(path.join(dir, f), { force: true }, () => {});
  }
}

app.setName('Lil Sebastian');

app.whenReady().then(() => {
  if (app.dock) app.dock.hide();
  cleanupStaleCaptures();

  const cfg = readConfig();
  hotkey = (cfg && cfg.hotkey) || DEFAULT_HOTKEY;
  buildTray();
  if (!cfg) {
    openHotkeyWindow(true); // first run: let them pick
  } else if (applyHotkey(hotkey)) {
    console.log(`Hotkey registered: ${hotkey}`);
  } else {
    console.error(`Could not register ${hotkey}. Pick another from the menu bar icon.`);
    openHotkeyWindow(false);
  }

  // `npm start -- --open some.png` annotates an existing image instead of capturing.
  const i = process.argv.indexOf('--open');
  if (i > -1 && process.argv[i + 1]) {
    const copy = path.join(os.tmpdir(), `annotate-${Date.now()}.png`);
    fs.copyFileSync(path.resolve(process.argv[i + 1]), copy);
    openEditor(copy, screen.getPrimaryDisplay());
  }

  // Triggers the macOS Screen Recording prompt the first time.
  if (systemPreferences.getMediaAccessStatus('screen') !== 'granted') {
    console.log('Screen Recording permission not granted yet. Captures will show only the wallpaper until it is.');
  }
});

app.on('window-all-closed', () => { /* stay in the menu bar */ });
app.on('will-quit', () => globalShortcut.unregisterAll());
