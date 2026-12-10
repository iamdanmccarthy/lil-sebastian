# Lil Sebastian

<img src="assets/icon.png" width="128" alt="Lil Sebastian icon">

A tiny macOS menu bar app: press a hotkey, drag over anything on screen, mark it up, and copy it to your clipboard.

**Hotkey → drag → annotate → ⌘C → paste anywhere.**

Tools: arrow, freehand, rectangle, text, pixelate (hide), numbered steps, 8 colors, undo.

## Install

1. Download the DMG for your Mac from the [latest release](https://github.com/iamdanmccarthy/lil-sebastian/releases/latest):
   - **Apple Silicon** (M1 and newer): `Lil-Sebastian-…-arm64.dmg`
   - **Intel**: `Lil-Sebastian-…-x64.dmg`

   Not sure which you have? Apple menu → About This Mac → Chip.
2. Open the DMG and drag **Lil Sebastian** into Applications.
3. Open Lil Sebastian from Applications. macOS will say it can't verify the app, because it isn't signed with a paid Apple developer account. Click **Done**, then go to System Settings → Privacy & Security, scroll down, and click **Open Anyway** next to Lil Sebastian.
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

## Run from source

Needs [Node.js](https://nodejs.org/) 20 or newer.

```bash
git clone https://github.com/iamdanmccarthy/lil-sebastian.git
cd lil-sebastian
npm install
npm start        # run it
npm run dist     # build the DMGs into dist/
```

From source, the macOS permission prompts name "Electron" instead of Lil Sebastian.

## Limitations

- Not signed or notarized, so macOS asks you to approve it once.
- No redo or crop yet.

## License

MIT
