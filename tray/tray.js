// Menu bar panel: recent captures as thumbnails you can drag into any app.
const grid = document.getElementById('grid');
const empty = document.getElementById('empty');
const clearBtn = document.getElementById('clear');

function render({ items, hotkey }) {
  document.getElementById('hotkey').textContent = hotkey || '';
  grid.replaceChildren();
  empty.hidden = items.length > 0;
  grid.hidden = items.length === 0;
  clearBtn.disabled = items.length === 0;

  for (const r of items) {
    const el = document.createElement('div');
    el.className = 'item';
    el.draggable = true;
    el.title = `${r.name}\nDrag into any app, click to copy, or Edit`;

    const img = document.createElement('img');
    img.src = r.url; // file:// URL with a cache-busting mtime
    el.append(img);

    const x = document.createElement('button');
    x.className = 'x'; x.textContent = '✕'; x.title = 'Remove';
    x.addEventListener('click', (e) => { e.stopPropagation(); window.trayApi.remove(r.name); });
    el.append(x);

    const edit = document.createElement('button');
    edit.className = 'edit'; edit.textContent = 'Edit'; edit.title = 'Open in the editor';
    edit.addEventListener('click', (e) => { e.stopPropagation(); window.trayApi.edit(r.name); });
    el.append(edit);

    const flash = document.createElement('div');
    flash.className = 'flash'; flash.textContent = 'Copied';
    el.append(flash);

    // The OS drag carries the real PNG file, so Finder, Slack, Mail, Claude etc. all accept it.
    el.addEventListener('dragstart', (e) => { e.preventDefault(); window.trayApi.startDrag(r.name); });
    el.addEventListener('click', async () => {
      if (await window.trayApi.copy(r.name)) {
        el.classList.add('copied');
        setTimeout(() => el.classList.remove('copied'), 700);
      }
    });
    grid.append(el);
  }
}

document.getElementById('capture').addEventListener('click', () => window.trayApi.capture());
clearBtn.addEventListener('click', () => window.trayApi.clear());
document.getElementById('menu').addEventListener('click', () => window.trayApi.menu());
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') window.trayApi.hide(); });

window.trayApi.onUpdate(render);
window.trayApi.list().then(render);
