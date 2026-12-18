# Lil Sebastian

<img src="assets/icon.png" width="128" alt="Lil Sebastian icon">

A tiny macOS menu bar app that gets a marked-up screenshot into your AI chat in one move.

**Hotkey → drag → draw an arrow → ⌘Enter → it's in Claude, waiting for your question.**

Tools: arrow, freehand, rectangle, text, pixelate (hide), numbered steps, 8 colors, undo.

## Send straight to Claude, Grok, ChatGPT and more

Most screenshot tools stop at the clipboard. Lil Sebastian takes the next step for you: it switches to your AI app and pastes the annotated screenshot into the message box. It doesn't press send, so you type your question and the screenshot is already there.

| Send to | Works with |
|---|---|
| **Claude** | the Claude desktop app |
| **Claude Code** | Ghostty, cmux, iTerm2, Terminal or Warp |
| **Grok Bot** | the Grok Bot desktop app |
| **ChatGPT** | the ChatGPT desktop app |
| **Slack** | the Slack desktop app |
| **Anything else** | pick any app with **Other App…** |

Choose the app once from the horse menu → **Send To**. The list only shows apps you have installed. After that, the editor's **Send to …** button, or ⌘Enter, delivers every capture there.

The details are handled for you:
- **Claude Code needs Ctrl+V, not ⌘V.** A terminal's ⌘V drops images, so Lil Sebastian sends terminals Ctrl+V, which is how Claude Code reads images. Every other app gets ⌘V.
- **It never pastes into the wrong app.** If your chosen app doesn't come to the front, it doesn't paste. The image stays on your clipboard and a notification tells you.
- **Two one-time permissions.** The first Send asks for **Automation**, to see which app is in front, and **Accessibility**, to press paste for you. Until you allow both, the image is still copied, so you can paste it yourself.

## Recent captures in the menu bar

Click the horse to see your last 10 captures as thumbnails. Right-click it (or ⋯ in the panel) for the menu.

- **Drag** a thumbnail into any app: Slack, Mail, Claude, Finder. It arrives as a PNG file.
- **Click** a thumbnail to copy it again.
- **Edit** (on hover) reopens it in the editor. The result is kept as a new capture and the original stays.
- **✕** removes one, **Clear** removes all.

Every capture you copy, send or save is kept, in `~/Library/Application Support/Lil Sebastian/recents/`. Closing the editor with Esc keeps nothing.

## Install

1. Download the DMG for your Mac from the [latest release](https://github.com/iamdanmccarthy/lil-sebastian/releases/latest):
   - **Apple Silicon** (M1 and newer): `Lil-Sebastian-…-arm64.dmg`
   - **Intel**: `Lil-Sebastian-…-x64.dmg`

   Not sure which you have? Apple menu → About This Mac → Chip.
2. Open the DMG and drag **Lil Sebastian** into Applications.
3. Open Lil Sebastian from Applications. It is signed and notarized by Apple, so it opens with no warning.
4. A little horse appears in your menu bar, and Lil Sebastian asks you to pick a capture hotkey. Press the keys you want, or click Done to keep **⌘⇧2**.
5. Your first capture triggers the **Screen Recording** permission prompt. Turn on Lil Sebastian in System Settings → Privacy & Security → Screen Recording, then quit it from the horse menu and open it again. Until you do, captures show only your wallpaper.

Keypad keys count as their own keys, so ⌃⌘ Keypad 1 is different from ⌃⌘ 1. Change your hotkey any time from the horse menu → Change Hotkey….

To start it automatically, tick the horse menu → Open at Login.

**Updating:** download the new DMG and replace the app in Applications. Because the app isn't signed, macOS may ask for Screen Recording permission again after an update.

## Using it

Press your hotkey, then drag a region. Press Space to capture a whole window instead, or Esc to cancel. The editor opens with the capture.

| Key | Tool |
|---|---|
| A | Arrow (default) |
| P | Freehand |
| R | Rectangle |
| T | Text: click to place, Esc to finish |
| B | Hide: pixelates a region. The original pixels are not in the copied image. |
| N | Numbered step. The number goes up by one each time. |
| V | Select, move, resize |

| Key | Action |
|---|---|
| ⌘C or Enter | Copy to clipboard and close (the round shutter button) |
| ⌘Enter | Send to your chosen app (see [Send To](#send-straight-to-claude-grok-chatgpt-and-more)) |
| ⌘S | Save as a PNG file |
| ⌘Z | Undo |
| Delete | Remove the selected item |
| Esc | Deselect, then close without copying |

Picking a color while something is selected recolors it.

## How it works

- `main.js`: menu bar icon, global hotkey, and macOS's built-in `screencapture -i` for the crosshair. It opens the editor and writes the clipboard.
- `editor/`: a [Fabric.js](https://fabricjs.com/) canvas. It draws at screen size and exports at full Retina resolution.
- `tray/` and `recents.js`: the recent captures panel and the folder it reads. `npm test` runs the tests for `recents.js`.
- `hotkey/`: the hotkey picker. Your choice is saved to `~/Library/Application Support/Lil Sebastian/config.json`.
- Captures are temp files, deleted when the editor closes (and any leftovers are cleared at startup). Nothing leaves your machine.

## Run from source

Needs [Node.js](https://nodejs.org/) 20 or newer.

```bash
git clone https://github.com/iamdanmccarthy/lil-sebastian.git
cd lil-sebastian
npm install
npm start        # run it
npm run dist     # build the DMGs into dist/
```

To annotate an image you already have: `npm start -- --open path/to/image.png`

From source, the macOS permission prompts name "Electron" instead of Lil Sebastian.

## Limitations

- Updates install themselves. From v1.0.1 on, the horse menu has Check for Updates… and Restart to Update. If you have v1.0.0, download v1.0.1 by hand once.
- No redo or crop yet.

## License

MIT
