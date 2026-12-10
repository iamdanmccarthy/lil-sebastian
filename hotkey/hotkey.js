const keyEl = document.getElementById('key');
const msg = document.getElementById('msg');
const firstRun = new URLSearchParams(location.search).get('firstRun') === '1';
if (firstRun) document.getElementById('title').textContent = 'Welcome to Lil Sebastian. Pick your hotkey';

function show(text, cls = '') { msg.textContent = text; msg.className = cls; }

(async () => {
  const cur = await window.hotkeyApi.get();
  keyEl.textContent = cur.pretty;
  show(firstRun ? 'Or click Done to keep this one.' : 'Current hotkey shown above.');
})();

// e.code -> Electron accelerator key. e.code tells keypad digits apart from the top row.
function keyFromCode(code) {
  let m;
  if ((m = code.match(/^Key([A-Z])$/))) return m[1];
  if ((m = code.match(/^Digit(\d)$/))) return m[1];
  if ((m = code.match(/^Numpad(\d)$/))) return `num${m[1]}`;
  if ((m = code.match(/^F(\d{1,2})$/))) return `F${m[1]}`;
  const map = {
    NumpadAdd: 'numadd', NumpadSubtract: 'numsub', NumpadMultiply: 'nummult', NumpadDivide: 'numdiv', NumpadDecimal: 'numdec',
    Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'",
    Comma: ',', Period: '.', Slash: '/', Backquote: '`', Space: 'Space', Tab: 'Tab',
    ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
  };
  return map[code] || null;
}

document.addEventListener('keydown', async (e) => {
  e.preventDefault();
  if (e.key === 'Escape') return window.hotkeyApi.close();
  const key = keyFromCode(e.code);
  if (!key) { keyEl.className = 'wait'; return; } // modifier only so far
  keyEl.className = '';
  const mods = [];
  if (e.ctrlKey) mods.push('Control');
  if (e.altKey) mods.push('Alt');
  if (e.shiftKey) mods.push('Shift');
  if (e.metaKey) mods.push('Command');
  if (!mods.some((m) => m !== 'Shift')) return show('Add ⌘, ⌃ or ⌥ so it does not clash with typing.', 'err');

  const accel = [...mods, key].join('+');
  keyEl.textContent = await window.hotkeyApi.pretty(accel);
  const res = await window.hotkeyApi.set(accel);
  if (res.ok) show('Saved.', 'ok'); else show(res.error, 'err');
});

document.getElementById('done').addEventListener('click', () => window.hotkeyApi.close());
