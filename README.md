# Lil Sebastian

<img src="assets/icon.png" width="128" alt="Lil Sebastian icon">

A tiny macOS menu bar app: press a hotkey, drag over anything on screen, mark it up, and copy it to your clipboard.

**Hotkey → drag → annotate → ⌘C → paste anywhere.**

Tools: arrow, freehand, rectangle, text, pixelate (hide), numbered steps, 8 colors, undo.

## Requirements

- macOS
- [Node.js](https://nodejs.org/) 20 or newer

## Install

```bash
git clone https://github.com/iamdanmccarthy/screenshot-annotator.git
cd screenshot-annotator
npm install
npm start
```

A little horse appears in your menu bar.

**First launch** asks you to pick a capture hotkey. Press the keys you want, or click Done to keep the default **⌘⇧2**. Keypad keys count as their own keys, so ⌃⌘ Keypad 1 is different from ⌃⌘ 1. Change it any time from the horse menu → Change Hotkey….

**First capture** triggers the macOS **Screen Recording** permission prompt:

1. Open System Settings → Privacy & Security → Screen Recording and turn on Electron.
2. Quit from the horse menu and run `npm start` again.

Until you do this, captures show only your wallpaper.

To start it automatically, tick the horse menu → Open at Login.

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
| ⌘C or Enter | Copy to clipboard and close |
| ⌘Enter | Send to your chosen app (see below) |
| ⌘S | Save as a PNG file |
| ⌘Z | Undo |
| Delete | Remove the selected item |
| Esc | Deselect, then close without copying |

Picking a color while something is selected recolors it.

## Send To

**Send to …** copies the image, switches to an app, and pastes it into the message box without sending, so you can add your question first. Choose the app from the horse menu → Send To. The list shows only apps you have installed: Claude, Claude Code in Ghostty, cmux, iTerm2, Terminal or Warp, Grok Bot, ChatGPT and Slack. Pick **Other App…** for anything else.

Terminals get Ctrl+V, which is how Claude Code reads an image. Everything else gets ⌘V.

The first Send asks for two macOS permissions: **Automation** (to control System Events) and **Accessibility** (to press paste for you). Until you allow both, the image is still copied, so you can paste it yourself.

Annotate an image you already have: `npm start -- --open path/to/image.png`

## How it works

- `main.js`: menu bar icon, global hotkey, and macOS's built-in `screencapture -i` for the crosshair. It opens the editor and writes the clipboard.
- `editor/`: a [Fabric.js](https://fabricjs.com/) canvas. It draws at screen size and exports at full Retina resolution.
- `hotkey/`: the hotkey picker. Your choice is saved to `~/Library/Application Support/Lil Sebastian/config.json`.
- Captures are temp files, deleted when the editor closes (and any leftovers are cleared at startup). Nothing leaves your machine.

## Limitations

- Runs from `npm start`. It is not a signed `.app`.
- No redo or crop yet.

## License

MIT
