# VLC Media Player JAWS Scripts

Accessibility scripts for **VLC Media Player 3.x** with **JAWS for Windows**, ported from the [VLC NVDA Add-on](https://github.com/javidominguez/VLC) by Javi Dominguez and enhanced with 3-state loop, mute, recording, and playback speed announcements.

## Requirements

- **VLC Media Player** 3.0 or higher
- **JAWS for Windows** 18 or higher (tested on modern JAWS builds using the JAWS UIA Script API)

## Features

- **Playback Controls Navigation:** Move through visible playback controls in VLC's main window with `Tab` and `Shift+Tab`, activate them with `Enter`, and restore focus to the playback controls pane with `JAWSKey+F5`.
- **Status Bar Readout:** Press `I` (or `JAWSKey+PageDown`) to hear the current track title, elapsed and total time in natural spoken format, playback state (`playing`), `recording`, `Muted`, and active modes (`Loop all`, `Loop one`, `Random`, etc.). Works even when VLC's Status Bar is hidden.
- **Elapsed Time on Seek:** Automatically announces elapsed time when skipping backward or forward with VLC's seek shortcuts.
- **Volume & Mute Feedback:** Announces the new volume percentage when adjusting volume and speaks `Muted` or `Unmuted` when pressing `M` or activating the Mute button.
- **3-State Loop & Shuffle Announcements:** Pressing `L` announces `Loop all`, `Loop one`, or `No loop`; pressing `R` announces `Shuffle mode` and its checked/unchecked state.
- **Recording Announcements:** Announces `Recording started` and `Recording stopped` when toggling recording via `Shift+R` or VLC's menu/toolbar, and reports `recording` in status readouts.
- **Playback Speed Announcements:** Automatically announces speed changes (for example, `Speed: 1.25x`) via UIA property-change events and speed hotkeys (`[`, `]`, `=`, `+`, `-`).
- **Window, Dialog & Menu Fixes:**
  - Announces the VLC window title when switching back into VLC.
  - Brings floating VLC panels, dialogs, or the anchored playlist to the front with `Control+Tab`.
  - Recovers focus cleanly with `Escape` if a Qt5 menu item remains stuck.
  - Strips raw HTML/style markup from Qt5 tooltips and descriptions.
- **Playlist, Media Information & Qt5 Controls:**
  - Scrolls and selects playlist items cleanly with `Up`/`Down Arrow`.
  - Prevents `Tab`/`Shift+Tab` from getting trapped at the end of multiline fields in the Media Information dialog and reads preceding labels for unnamed fields.
  - Announces spin button values on focus and value change.
  - Tracks character, word, Home/End, editing, and selection navigation in Qt5 editable text fields (with Braille output and `JAWSKey+Shift+DownArrow` to read the current selection).
- **Configurable Verbosity & Built-in Help:** Toggle elapsed time and volume announcements with `JAWSKey+Shift+V` (persisted in `vlc.jcf`), check the script revision with `JAWSKey+Q`, view all hotkeys with `JAWSKey+H`, and hear screen-sensitive help with `JAWSKey+F1`.

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Tab` / `Shift+Tab` | Move to the next / previous visible playback control in the main window |
| `Enter` | Activate the currently selected playback control |
| `JAWSKey+F5` | Restore focus to the playback controls pane |
| `I` or `JAWSKey+PageDown` | Read playback status (track title, elapsed/total time, playing, recording, muted, modes) |
| `Left` / `Right Arrow` (plain, `Shift`, `Control`, `Alt`, `Control+Alt`) | Seek backward / forward and announce elapsed time |
| `Up` / `Down Arrow`, `Control+Up` / `Down Arrow` | Adjust volume and announce the new volume level |
| `M` | Toggle Mute (`Muted` / `Unmuted`) |
| `L` | Cycle Loop mode (`Loop all` / `Loop one` / `No loop`) |
| `R` | Toggle Shuffle / Random mode (`checked` / `unchecked`) |
| `Shift+R` | Toggle Recording (`Recording started` / `Recording stopped`) |
| `[` / `]` / `=` / `+` / `-` | Change playback speed and announce the new speed |
| `Control+Tab` | Bring layered VLC dialogs/panels or the anchored playlist to the front |
| `Escape` | Leave a stuck Qt5 menu and return focus |
| `JAWSKey+Shift+V` | Toggle elapsed time and volume announcements on or off |
| `JAWSKey+Q` | Announce the installed VLC script version/revision |
| `JAWSKey+H` | Open the hotkey list in the JAWS Virtual Viewer |
| `JAWSKey+F1` | Speak screen-sensitive help for the current VLC view |

## Installation

### Option 1: Graphical Installer (Recommended)
1. Download and run `VLC_JAWS_Scripts_Installer.exe` from the Releases page.
2. Click **Next** on the Welcome screen.
3. All compatible installed JAWS versions are detected and pre-selected; use `Up`/`Down Arrow` and `Spacebar` to adjust selections if needed, then press **Install** (`Alt+I`).
4. Any existing `vlc.*` script files are backed up automatically to a timestamped `vlc_backup_*` subfolder, and `vlc.jss` is compiled into `vlc.jsb` automatically for each selected JAWS version.

### Option 2: Manual Installation (ZIP Archive)
1. Download `VLC_JAWS_Scripts_v*.zip` and extract all files directly into your JAWS user settings folder:
   ```text
   %APPDATA%\Freedom Scientific\JAWS\<version>\Settings\enu
   ```
   *(Replace `enu` with your JAWS language folder if you use a non-English JAWS installation.)*
2. Open VLC Media Player, press `JAWSKey+0` to open `vlc.jss` in JAWS Script Manager, and press `Control+S` to compile `vlc.jsb` for your JAWS version.

## Building from Source

To rebuild the NSIS installer (`VLC_JAWS_Scripts_Installer.exe`) and the release `.zip` archive after modifying the scripts:

1. Install [NSIS 3.x](https://nsis.sourceforge.io/).
2. Run the build script from the repository root in PowerShell:
   ```powershell
   powershell -ExecutionPolicy Bypass -File ".\installer\build_installer.ps1"
   ```

## Credits & License

- Ported from the [VLC NVDA Add-on](https://github.com/javidominguez/VLC) originally created by Javi Dominguez.
- Covered by the **GNU General Public License**; see [COPYING.txt](COPYING.txt) for details.
