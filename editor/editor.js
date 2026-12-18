/* global fabric */
const COLORS = ['#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#0a84ff', '#af52de', '#ffffff', '#000000'];
const STROKE = 4;
const PIXEL_BLOCK = 10; // display px per pixelation block

let color = COLORS[0];
let tool = 'arrow';
let scale = 1; // image px per display px, for full-res export
let canvas;
const history = []; // objects in the order they were added, for undo

// ---------- setup ----------
(async function init() {
  const cap = await window.api.getCapture();
  if (!cap) return window.api.close();
  scale = cap.scale;
  if (cap.sendTo) {
    const b = document.getElementById('send');
    b.textContent = `Send to ${cap.sendTo}`;
    b.hidden = false;
  }

  canvas = new fabric.Canvas('c', {
    width: cap.width,
    height: cap.height,
    selection: false,
    preserveObjectStacking: true,
  });

  const bg = await fabric.FabricImage.fromURL(cap.dataURL);
  bg.set({ scaleX: 1 / scale, scaleY: 1 / scale, selectable: false, evented: false });
  canvas.backgroundImage = bg;
  canvas.requestRenderAll();

  buildPalette();
  wireToolbar();
  wireCanvas();
  setTool('arrow');
})();

// ---------- toolbar ----------
function buildPalette() {
  const pal = document.getElementById('palette');
  COLORS.forEach((c) => {
    const b = document.createElement('button');
    b.style.background = c;
    b.addEventListener('click', () => { setColor(c); pal.hidden = true; });
    pal.appendChild(b);
  });
  setColor(color);
  document.getElementById('color').addEventListener('click', (e) => {
    e.stopPropagation();
    pal.hidden = !pal.hidden;
  });
  document.addEventListener('click', (e) => {
    if (!pal.contains(e.target)) pal.hidden = true;
  });
}

function setColor(c) {
  color = c;
  document.getElementById('swatch').style.background = c;
  document.querySelectorAll('#palette button').forEach((b) => b.classList.toggle('on', b.style.background === hexToRgb(c)));
  if (canvas) {
    if (canvas.freeDrawingBrush) canvas.freeDrawingBrush.color = c;
    canvas.getActiveObjects().forEach(recolor);
    canvas.requestRenderAll();
  }
}

function wireToolbar() {
  document.querySelectorAll('[data-tool]').forEach((b) => b.addEventListener('click', () => setTool(b.dataset.tool)));
  document.getElementById('undo').addEventListener('click', undo);
  document.getElementById('done').addEventListener('click', copyOut);
  document.getElementById('save').addEventListener('click', saveOut);
  document.getElementById('send').addEventListener('click', sendOut);
}

function setTool(t) {
  tool = t;
  document.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('active', b.dataset.tool === t));
  if (!canvas) return;
  canvas.isDrawingMode = t === 'pen';
  if (t === 'pen') {
    canvas.freeDrawingBrush = new fabric.PencilBrush(canvas);
    canvas.freeDrawingBrush.color = color;
    canvas.freeDrawingBrush.width = STROKE;
  }
  const selecting = t === 'select';
  canvas.selection = selecting;
  canvas.skipTargetFind = !selecting;
  canvas.defaultCursor = selecting ? 'default' : 'crosshair';
  if (!selecting) canvas.discardActiveObject();
  canvas.requestRenderAll();
}

// ---------- drawing ----------
let start = null;
let draft = null;

function wireCanvas() {
  canvas.on('mouse:down', (opt) => {
    if (tool === 'select' || tool === 'pen') return;
    const p = canvas.getScenePoint(opt.e);

    if (tool === 'text') return placeText(p);
    if (tool === 'step') return placeStep(p);

    start = p;
    if (tool === 'rect') {
      draft = new fabric.Rect({ left: p.x, top: p.y, width: 1, height: 1, fill: 'transparent', stroke: color, strokeWidth: STROKE, rx: 3, ry: 3, strokeUniform: true });
    } else if (tool === 'hide') {
      draft = new fabric.Rect({ left: p.x, top: p.y, width: 1, height: 1, fill: 'rgba(0,0,0,0.25)', stroke: '#fff', strokeWidth: 1, strokeDashArray: [5, 4] });
    } else if (tool === 'arrow') {
      draft = makeArrow(p.x, p.y, p.x + 1, p.y + 1);
    }
    if (draft) { draft.set({ selectable: false, evented: false }); canvas.add(draft); }
  });

  canvas.on('mouse:move', (opt) => {
    if (!start || !draft) return;
    const p = canvas.getScenePoint(opt.e);
    if (tool === 'arrow') {
      canvas.remove(draft);
      draft = makeArrow(start.x, start.y, p.x, p.y);
      draft.set({ selectable: false, evented: false });
      canvas.add(draft);
    } else {
      draft.set({
        left: Math.min(start.x, p.x),
        top: Math.min(start.y, p.y),
        width: Math.abs(p.x - start.x),
        height: Math.abs(p.y - start.y),
      });
    }
    canvas.requestRenderAll();
  });

  canvas.on('mouse:up', (opt) => {
    if (!start || !draft) return;
    const p = canvas.getScenePoint(opt.e);
    const tiny = Math.hypot(p.x - start.x, p.y - start.y) < 4;
    canvas.remove(draft);

    if (!tiny) {
      if (tool === 'hide') {
        commit(pixelate(draft.left, draft.top, draft.width, draft.height));
      } else {
        draft.set({ selectable: true, evented: true });
        commit(draft);
      }
    }
    start = null;
    draft = null;
    canvas.requestRenderAll();
  });

  canvas.on('path:created', (e) => {
    history.push(e.path);
  });
}

function commit(obj) {
  canvas.add(obj);
  history.push(obj);
}

function makeArrow(x1, y1, x2, y2) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const head = 18;
  const spread = Math.PI / 7;
  const hx1 = x2 - head * Math.cos(ang - spread);
  const hy1 = y2 - head * Math.sin(ang - spread);
  const hx2 = x2 - head * Math.cos(ang + spread);
  const hy2 = y2 - head * Math.sin(ang + spread);
  // shaft stops at the base of the head so the tip stays sharp
  const bx = x2 - head * 0.8 * Math.cos(ang);
  const by = y2 - head * 0.8 * Math.sin(ang);
  const d = `M ${x1} ${y1} L ${bx} ${by} M ${hx1} ${hy1} L ${x2} ${y2} L ${hx2} ${hy2} Z`;
  const arrow = new fabric.Path(d, {
    stroke: color, fill: color, strokeWidth: STROKE, strokeLineCap: 'round', strokeLineJoin: 'round',
  });
  arrow.kind = 'arrow';
  return arrow;
}

function placeText(p) {
  const t = new fabric.IText('', {
    left: p.x, top: p.y - 14,
    fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif',
    fontSize: 24, fontWeight: 700,
    fill: color, stroke: contrastOf(color), strokeWidth: 4, paintFirst: 'stroke',
  });
  t.kind = 'text';
  commit(t);
  setTool('select');
  canvas.setActiveObject(t);
  t.enterEditing();
  t.on('editing:exited', () => {
    if (!t.text.trim()) { canvas.remove(t); history.splice(history.indexOf(t), 1); }
  });
  canvas.requestRenderAll();
}

function placeStep(p) {
  const n = canvas.getObjects().filter((o) => o.kind === 'step').length + 1;
  const circle = new fabric.Circle({ radius: 15, fill: color, stroke: '#fff', strokeWidth: 2, originX: 'center', originY: 'center' });
  const label = new fabric.FabricText(String(n), {
    fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif', fontSize: 16, fontWeight: 700,
    fill: contrastOf(color), originX: 'center', originY: 'center',
  });
  const g = new fabric.Group([circle, label], { left: p.x, top: p.y, originX: 'center', originY: 'center' });
  g.kind = 'step';
  commit(g);
  canvas.requestRenderAll();
}

// Pixelates the screenshot under a rectangle. Bakes the blocks into a new image,
// so the original pixels are not in the export.
function pixelate(x, y, w, h) {
  const src = canvas.backgroundImage.getElement();
  const sx = Math.round(x * scale), sy = Math.round(y * scale);
  const sw = Math.max(1, Math.round(w * scale)), sh = Math.max(1, Math.round(h * scale));

  const small = document.createElement('canvas');
  small.width = Math.max(1, Math.round(w / PIXEL_BLOCK));
  small.height = Math.max(1, Math.round(h / PIXEL_BLOCK));
  small.getContext('2d').drawImage(src, sx, sy, sw, sh, 0, 0, small.width, small.height);

  const big = document.createElement('canvas');
  big.width = sw;
  big.height = sh;
  const ctx = big.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(small, 0, 0, small.width, small.height, 0, 0, sw, sh);

  const img = new fabric.FabricImage(big, { left: x, top: y, scaleX: 1 / scale, scaleY: 1 / scale });
  img.kind = 'hide';
  return img;
}

function recolor(o) {
  if (o.kind === 'arrow') o.set({ stroke: color, fill: color });
  else if (o.kind === 'text') o.set({ fill: color, stroke: contrastOf(color) });
  else if (o.kind === 'step') {
    const [circle, label] = o.getObjects();
    circle.set({ fill: color });
    label.set({ fill: contrastOf(color) });
    o.dirty = true;
  } else if (o.kind === 'hide') { /* no color */ }
  else if (o.type === 'path') o.set({ stroke: color });
  else if (o.type === 'rect') o.set({ stroke: color });
}

// ---------- actions ----------
function undo() {
  const o = history.pop();
  if (o) { canvas.remove(o); canvas.requestRenderAll(); }
}

function deleteSelected() {
  canvas.getActiveObjects().forEach((o) => {
    canvas.remove(o);
    const i = history.indexOf(o);
    if (i >= 0) history.splice(i, 1);
  });
  canvas.discardActiveObject();
  canvas.requestRenderAll();
}

function exportPNG() {
  const active = canvas.getActiveObject();
  if (active && active.isEditing) active.exitEditing();
  canvas.discardActiveObject();
  canvas.renderAll();
  return canvas.toDataURL({ format: 'png', multiplier: scale });
}

// Press the shutter visibly (click, ⌘C or Enter), then copy. The window closes on copy,
// so wait a beat for the press to show. Guard against a double press copying twice.
let copying = false;
function copyOut() {
  if (copying) return;
  copying = true;
  const png = exportPNG();
  document.getElementById('done').classList.add('pressed');
  setTimeout(() => window.api.copy(png), 160);
}
function saveOut() { window.api.save(exportPNG()); }
function sendOut() { if (!document.getElementById('send').hidden) window.api.send(exportPNG()); }

function editingText() {
  const a = canvas && canvas.getActiveObject();
  return !!(a && a.isEditing);
}

// Cmd shortcuts arrive from the main process so no app menu can swallow them.
window.api.onShortcut((key) => {
  if (editingText()) {
    if (key === 'c') document.execCommand('copy');
    if (key === 'z') document.execCommand('undo');
    return;
  }
  if (key === 'c') copyOut();
  if (key === 'z') undo();
  if (key === 's') saveOut();
  if (key === 'w') window.api.close();
  if (key === 'enter') sendOut();
});

const KEYS = { v: 'select', a: 'arrow', p: 'pen', r: 'rect', t: 'text', b: 'hide', n: 'step' };
document.addEventListener('keydown', (e) => {
  if (!canvas || e.metaKey || e.ctrlKey) return;
  if (editingText()) {
    if (e.key === 'Escape') canvas.getActiveObject().exitEditing();
    return;
  }
  const k = e.key.toLowerCase();
  if (KEYS[k]) return setTool(KEYS[k]);
  if (e.key === 'Enter') { e.preventDefault(); return copyOut(); }
  if (e.key === 'Backspace' || e.key === 'Delete') return deleteSelected();
  if (e.key === 'Escape') {
    const pal = document.getElementById('palette');
    if (!pal.hidden) { pal.hidden = true; return; }
    if (canvas.getActiveObject()) { canvas.discardActiveObject(); canvas.requestRenderAll(); return; }
    window.api.close();
  }
});

// ---------- helpers ----------
function contrastOf(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 > 160 ? '#000000' : '#ffffff';
}
function hexToRgb(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
}
