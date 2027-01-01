# VLC Media Player JAWS Scripts

Accessibility scripts for **VLC Media Player 3.x** with **JAWS for Windows**, featuring 3-state loop, mute, recording, playback speed, time announcements, and accessible playlist reordering.

## Requirements

- **VLC Media Player** 3.0 or higher
- **JAWS for Windows** 18 or higher (tested on modern JAWS builds using the JAWS UIA Script API)

## Features

- **Playback Controls Navigation:** Move through visible playback controls in VLC's main window with `Tab` and `Shift+Tab`, activate them with `Enter`, and restore focus to the playback controls pane with `JAWSKey+F5`. Pressing `Tab` while controls are hidden in full screen announces `No controls, exit full screen first`.
- **Stop & Full Screen Announcements:** Press `S` (or the Stop button) to hear `Stopped` or `Already stopped`; press `F` / `F11` (or the Fullscreen button) to hear `Full Screen is shown`, `Exited full screen`, or `Full screen not available` when no video is playing; press `Escape` to hear `Exited full screen` when leaving full screen.
- **Status Bar Readout:** Press `I` (or `JAWSKey+PageDown`) to hear the current track title, elapsed and total time in natural spoken format, playback state (`playing`), `recording`, `Muted`, and active modes (`Loop all`, `Loop one`, `Random`, etc.). Works even when VLC's Status Bar is hidden.
- **Elapsed Time on Seek:** Automatically announces elapsed time when skipping backward or forward with VLC's seek shortcuts.
- **Volume & Mute Feedback:** Announces the new volume percentage when adjusting volume and speaks `Muted` or `Unmuted` when pressing `M` or activating the Mute button.
- **3-State Loop & Shuffle Announcements:** Pressing `L` announces `Loop all`, `Loop one`, or `No loop`; pressing `R` announces `Shuffle mode` and its checked/unchecked state.
- **Recording Announcements:** Announces `Recording started` and `Recording stopped` when toggling recording via `Shift+R` or VLC's menu/toolbar, and reports `recording` in status readouts.
- **Playback Speed Announcements:** Automatically announces speed changes (for example, `Speed: 1.25x`) via UIA property-change events and speed hotkeys (`[`, `]`, `=`, `+`, `-`), and pressing `=` always announces `Normal speed: 1.00x`.
- **Accessible Go to Time Dialog:** In VLC's Go to Time dialog (`Control+T`), announces the current playback time and the hours, minutes, and seconds as you type or change them, moves to the next part automatically, and names the reset button.
- **Window, Dialog & Menu Fixes:**
  - Announces the VLC window title when switching back into VLC.
  - Brings floating VLC panels, dialogs, or the anchored playlist to the front with `Control+Tab`.
  - Recovers focus cleanly with `Escape` if a Qt5 menu item remains stuck.
  - Strips raw HTML/style markup from Qt5 tooltips and descriptions.
- **Playlist, Media Information & Qt5 Controls:**
  - Toggling the anchored playlist with `Control+L` announces `Playlist` / `Playlist closed`, focuses directly on the tracks list, and always speaks each track's **Title and Duration** (plus `selected` / `cut` state).
  - Accessible Playlist multi-selection and drag-and-drop reordering (`Control+Space`, `Control+Up`/`Down`, `Shift+Up`/`Down`, `Control+A`, `Control+X`/`Control+Shift+X`, `Control+Shift+V`/`Control+V` above, `Control+Alt+V` below) without changing volume, pausing playback, or accidentally playing moved tracks. Works with the whole playlist, including tracks that are not on screen, and announces a move only after checking the new order.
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
| `T` then `E` | Enter time mode (`Command started`, lasts 3 seconds, `Escape` cancels it) and announce **elapsed time** |
| `T` then `R` | Enter time mode (`Command started`) and announce **remaining time** |
| `T` then `T` | Enter time mode (`Command started`) and announce **total time** |
| `Left` / `Right Arrow` (plain, `Shift`, `Control`, `Alt`, `Control+Alt`) | Seek backward / forward and announce elapsed time |
| `Up` / `Down Arrow`, `Control+Up` / `Down Arrow` | Adjust volume and announce the new volume level |
| `M` | Toggle Mute (`Muted` / `Unmuted`) |
| `S` | Stop playback (`Stopped` / `Already stopped`) |
| `F` / `F11` | Toggle full screen (`Full Screen is shown` / `Exited full screen`, or `Full screen not available` when no video is playing) |
| `L` | Cycle Loop mode (`Loop all` / `Loop one` / `No loop`) |
| `R` | Toggle Shuffle / Random mode (`checked` / `unchecked`) |
| `Shift+R` | Toggle Recording (`Recording started` / `Recording stopped`) |
| `[` / `]` / `+` / `-` | Change playback speed and announce the new speed |
| `=` | Reset playback speed to normal and announce `Normal speed: 1.00x` |
| `Control+L` | Toggle the anchored Playlist view (`Playlist` / `Playlist closed`) and enable native playlist navigation |
| `Control+Tab` | Bring layered VLC dialogs/panels or the anchored playlist to the front |
| `Escape` | Cancel a pending playlist cut or clear playlist selection, exit full screen (`Exited full screen`), or leave a stuck Qt5 menu and return focus |
| `JAWSKey+Shift+V` | Toggle elapsed time and volume announcements on or off |
| `JAWSKey+Q` | Announce the installed VLC script version/revision |
| `JAWSKey+H` | Open the hotkey list in the JAWS Virtual Viewer |
| `JAWSKey+F1` | Speak screen-sensitive help for the current VLC view |
| `JAWSKey+Control+Shift+D` | Speak technical details about the VLC window, useful when reporting a problem |

### Playlist Multi-Selection & Accessible Reordering Shortcuts

When focused in VLC's Playlist tracks list (docked or undocked), JAWS announces each track's **Title and Duration** (plus `selected` / `cut` state) and provides File-Explorer-style selection and accessible drag-and-drop reordering:

| Shortcut (in Playlist Tracks) | Action |
| :--- | :--- |
| `Up` / `Down Arrow` | Move through playlist tracks (announces `Title, Duration`) without clearing selection; announces `Beginning of playlist` / `End of playlist` at the ends instead of changing the volume |
| `Control+Up` / `Control+Down` | Move through playlist tracks without changing volume and without clearing selection |
| `Control+Space` | Select or unselect the focused track (`Selected <title>, N items selected` / `Unselected <title>`) without pausing playback |
| `Shift+Up` / `Shift+Down` | Extend selection to the previous or next track |
| `Control+A` | Select all tracks in the playlist |
| `Control+X` or `Control+Shift+X` | Cut selected track(s) (or focused track) for moving (`Cut ..., ready to move`) |
| `Control+Shift+V` (or `Control+V` when tracks are cut) | Move cut track(s) **above** the focused track (`Moved ... above <target>`, or `Move not completed` if VLC did not move every track); plain `Control+V` still opens VLC's Open URL dialog when nothing is cut |
| `Control+Alt+V` | Move cut track(s) **below** the focused track (`Moved ... below <target>`) |
| `Escape` | Cancel pending cut (`Cut cancelled`) or clear playlist selection (`Selection cleared`) |

### Go to Time Dialog Shortcuts

In the time field of VLC's Go to Time dialog (`Control+T`):

| Shortcut (in the Time Field) | Action |
| :--- | :--- |
| `0` to `9` | Type the hours, minutes, or seconds; the next part is selected automatically when the current one is complete |
| `Tab` / `Shift+Tab` | Move to the next / previous part, or leave the time field |
| `Left` / `Right Arrow` (plain or `Control`) | Move to the previous / next part |
| `Home` / `End` | Move to the hours / seconds |
| `Up` / `Down Arrow` (plain or `Control`) | Change the current part by 1 |
| `PageUp` / `PageDown` | Change the current part by 10 |
| `Backspace` or `Delete` | Set the current part to 0 |
| `Space` | Announce the whole time |
| `Enter` | Go to the time |

## Installation

### Option 1: Graphical Installer (Recommended)
1. Download and run `VLC_JAWS_Scripts_v*_Installer.exe` from the [Releases](https://github.com/ArslanAnwarCom/VLC-Media-Player-JAWS-Scripts/releases) page.
2. If previous VLC JAWS scripts are already installed, Setup will ask whether to uninstall them first. Choose **Yes** to remove the previous scripts and proceed to the installation wizard (choosing **No** cancels installation).
3. Click **Next** on the Welcome screen.
4. All compatible installed JAWS versions are detected and pre-selected; use `Up`/`Down Arrow` and `Spacebar` to adjust selections if needed, then press **Install** (`Alt+I`).
5. The scripts are installed and compiled automatically into `vlc.jsb` for each selected JAWS version.

### Option 2: Manual Installation (ZIP Archive)
1. Download `VLC_JAWS_Scripts_*.zip` from the [Releases](https://github.com/ArslanAnwarCom/VLC-Media-Player-JAWS-Scripts/releases) page and extract all files directly into your JAWS user settings folder:
   ```text
   %APPDATA%\Freedom Scientific\JAWS\<version>\Settings\enu
   ```
   *(Replace `enu` with your JAWS language folder if you use a non-English JAWS installation.)*
2. Open VLC Media Player, press `JAWSKey+0` to open `vlc.jss` in JAWS Script Manager, and press `Control+S` to compile `vlc.jsb` for your JAWS version.

## Related Project

- **Using NVDA instead of JAWS?** Check out the companion [VLC Media Player NVDA Add-on](https://github.com/ArslanAnwarCom/VLC-Media-Player-NVDA-AddOn) with matching features and keyboard shortcuts.

## License

Covered by the **GNU General Public License**.
