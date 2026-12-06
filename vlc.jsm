; =============================================================================
; VLC Media Player 3.x JAWS Scripts - Message File (vlc.jsm)
; All spoken and braille messages are centralized here for easy localization.
; =============================================================================

Messages

@msgVlcScriptName
VLC Media Player (revision %1)
@@

@msgPlaylist
Playlist
@@

@msgPlaylistClosed
Playlist closed
@@

@msgEmpty
Empty
@@

@msgPlaying
playing
@@

@msgPauseKeyword
Pause
@@

@msgRecordKeyword
Record
@@

@msgTimeOfTime
%1 of %2
@@

@msgHoursPlural
%1 hours 
@@

@msgHourSingular
%1 hour 
@@

@msgMinutesPlural
%1 minutes 
@@

@msgMinuteSingular
%1 minute 
@@

@msgSecondsPlural
%1 seconds
@@

@msgSecondSingular
%1 second
@@

@msgNoControlsAvailable
There are no controls available
@@

@msgNoControlsExitFullScreen
No controls, exit full screen first
@@

@msgFullScreenShown
Full Screen is shown
@@

@msgFullScreenExited
Exited full screen
@@

@msgFullScreenUnavailable
Full screen not available
@@

@msgStopped
Stopped
@@

@msgAlreadyStopped
Already stopped
@@

@msgChecked
checked
@@

@msgUnchecked
unchecked
@@

@msgPressed
pressed
@@

@msgRepeatMode
Repeat mode
@@

@msgLoopAll
Loop all
@@

@msgLoopOne
Loop one
@@

@msgNoLoop
No loop
@@

@msgShuffleMode
Shuffle mode
@@

@msgVolume
Volume %1
@@

@msgMuted
Muted
@@

@msgUnmuted
Unmuted
@@

@msgRecordingStarted
Recording started
@@

@msgRecordingStopped
Recording stopped
@@

@msgRecording
recording
@@

@msgSpeed
Speed: %1
@@

@msgNormalSpeed
Normal speed: %1
@@

@msgVerbosityOn
Announce elapsed time and volume on
@@

@msgVerbosityOff
Announce elapsed time and volume off
@@

@msgSelected
selected
@@

@msgDeselected
deselected
@@

@msgSelectionRemoved
selection removed
@@

@msgNoSelection
No selection
@@

@msgBlank
blank
@@

@msgSpace
space
@@

@msgNotInMainWindow
Not in VLC main playback window
@@

@msgNoDialogOrPlaylist
No layered dialog or anchored playlist found
@@

@msgVlcHotKeyHelp
VLC Media Player JAWS Script Hotkeys:

Playback Control Navigation (in main window):
Tab: Move to next playback control (announces "No controls, exit full screen first" when controls are hidden in full screen).
Shift+Tab: Move to previous playback control.
Enter: Activate the selected playback control.
JAWSKey+F5: Restore focus to the playback controls pane.
Control+L: Toggle anchored Playlist view and switch to native Playlist navigation.
Control+Tab: Bring layered panels, dialogs, or the anchored playlist to the front.
Escape: Exit full screen mode, or leave a stuck menu and return focus to parent menu or main window.

Playback Status and Controls:
I (or JAWSKey+PageDown): Read status bar information (track title, elapsed and total time, playing state, recording, muted, and active modes).
S: Stop playback (Stopped or Already stopped).
F / F11: Toggle full screen mode (Full Screen is shown, Exited full screen, or Full screen not available).
L: Cycle Loop mode (Loop all, Loop one, No loop).
R: Toggle Shuffle mode and announce its state.
M: Toggle Mute and announce Muted or Unmuted.
Shift+R: Toggle Recording and announce Recording started or Recording stopped.
Left/Right Arrow (with Shift, Control, Alt, or Control+Alt): Seek backward/forward and announce elapsed time.
Up/Down Arrow (and Control+Up/Down Arrow): Adjust volume and announce the new volume level.
[ / ] / + / -: Change playback speed (speed changes are also announced automatically).
=: Reset playback speed to normal and announce Normal speed: 1.00x.

Settings and Help:
JAWSKey+Shift+V: Toggle announcing elapsed time and volume on or off (saved automatically).
JAWSKey+Q: Announce the installed VLC script version/revision.
JAWSKey+H: Display this hotkey help list.
JAWSKey+F1: Speak screen-sensitive help for the current VLC view.

Press Escape to close this window.
@@

@msgScreenSensitiveHelpMain
You are in the VLC Media Player main playback window.
Use Tab and Shift+Tab to move through the playback controls and press Enter to activate them.
Press I to read playback status information, L to toggle Repeat, R to toggle Shuffle, Shift+R to toggle Recording, Control+Tab to focus floating panels or the anchored playlist, and JAWSKey+F5 if Tab navigation stops working.
Press JAWSKey+Shift+V to toggle elapsed time and volume announcements, or JAWSKey+H for the full list of hotkeys.
@@

@msgScreenSensitiveHelpPlaylist
You are in the VLC Playlist.
Use Up and Down Arrow to navigate through playlist items, Enter to play the selected item, and Control+Tab or Escape to switch back to the main window.
@@

@msgScreenSensitiveHelpEdit
You are in a VLC Qt editable text field.
Type normally and use Left/Right Arrow, Control+Left/Right Arrow, Home, End, Shift selection keys, Backspace, Delete, and JAWSKey+Shift+DownArrow to read the current selection.
@@

@msgScreenSensitiveHelpMediaInfo
You are in the VLC Media Information dialog.
Use Tab and Shift+Tab to move cleanly across all metadata fields without getting trapped at the end of multiline fields.
@@

EndMessages
