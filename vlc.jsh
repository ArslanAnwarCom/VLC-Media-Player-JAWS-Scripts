; =============================================================================
; VLC Media Player 3.x JAWS Scripts - Header File (vlc.jsh)
; Accessibility enhancements with 3-state loop, mute, recording, and
; playback speed announcements.
; =============================================================================

Const
	; Script version / revision announced on JAWSKey+Q
	VLC_SCRIPT_REVISION = "1.1.3",

	; Win32 WS_CAPTION style bitmask for fullscreen window detection
	VLC_WS_CAPTION = 0x00C00000,

	; VLC Qt5 window class names and window titles
	VLC_CLASS_MAIN = "Qt5QWindowIcon",
	VLC_CLASS_TOOL = "Qt5QWindowToolSaveBits",
	VLC_CLASS_POPUPMENU = "#32768",
	VLC_WND_PLAYLIST = "PlaylistWidgetClassWindow",
	VLC_WND_STANDARD_PL = "StandardPLPanelClassWindow",

	; Window styles matched in VLC 3.x Qt5 UI
	VLC_STYLE_EMBEDDED_WND = 1442840576,
	VLC_STYLE_MEDIAINFO_EDIT = -1764884480,

	; INI configuration file and keys (persisted in vlc.jcf)
	VLC_CONFIG_FILE = "vlc.jcf",
	VLC_CONFIG_SECTION = "VLC",
	VLC_KEY_REPORT_TIME_VOL = "ReportTimeAndVolume",

	; MSAA LegacyIAccessible state bitmasks (prefixed to avoid header collisions)
	VLC_MSAA_STATE_UNAVAILABLE = 0x00000001,
	VLC_MSAA_STATE_SELECTED    = 0x00000002,
	VLC_MSAA_STATE_FOCUSED     = 0x00000004,
	VLC_MSAA_STATE_PRESSED     = 0x00000008,
	VLC_MSAA_STATE_CHECKED     = 0x00000010,
	VLC_MSAA_STATE_INVISIBLE   = 0x00008000,
	VLC_MSAA_STATE_OFFSCREEN   = 0x00010000,

	; MSAA LegacyIAccessible role IDs
	VLC_MSAA_ROLE_MENUBAR      = 0x00000002,
	VLC_MSAA_ROLE_GRIP         = 0x00000004,
	VLC_MSAA_ROLE_WINDOW       = 0x00000009,
	VLC_MSAA_ROLE_MENUPOPUP    = 0x0000000B,
	VLC_MSAA_ROLE_MENUITEM     = 0x0000000C,
	VLC_MSAA_ROLE_PANE         = 0x00000010,
	VLC_MSAA_ROLE_DIALOG       = 0x00000012,
	VLC_MSAA_ROLE_BORDER       = 0x00000013,
	VLC_MSAA_ROLE_STATUSBAR    = 0x00000017,
	VLC_MSAA_ROLE_TABLE        = 0x00000018,
	VLC_MSAA_ROLE_COLUMNHEADER = 0x00000019,
	VLC_MSAA_ROLE_LIST         = 0x00000021,
	VLC_MSAA_ROLE_LISTITEM     = 0x00000022,
	VLC_MSAA_ROLE_OUTLINE      = 0x00000023,
	VLC_MSAA_ROLE_OUTLINEITEM  = 0x00000024,
	VLC_MSAA_ROLE_STATICTEXT   = 0x00000029,
	VLC_MSAA_ROLE_TEXT         = 0x0000002A,
	VLC_MSAA_ROLE_PUSHBUTTON   = 0x0000002B,
	VLC_MSAA_ROLE_CHECKBUTTON  = 0x0000002C,
	VLC_MSAA_ROLE_SPINBUTTON   = 0x00000034,
	VLC_MSAA_ROLE_BUTTONMENU   = 0x00000039,
	VLC_MSAA_ROLE_SPLITBUTTON  = 0x0000003E,

	; Timing delays (in tenths of a second for JAWS ScheduleFunction/Delay)
	VLC_DELAY_SHORT = 1,
	VLC_DELAY_STATE = 2,

	; Repeat/Shuffle button offset from end of playback controls (matches NVDA)
	VLC_CHECK_SHUFFLE = 1,
	VLC_CHECK_REPEAT  = 2,

	; VLC 3-state loop mode values
	VLC_LOOP_NONE = 0,
	VLC_LOOP_ALL  = 1,
	VLC_LOOP_ONE  = 2,

	; Parts of the Go to Time field
	VLC_GOTO_HOURS   = 0,
	VLC_GOTO_MINUTES = 1,
	VLC_GOTO_SECONDS = 2,

	; Key messages posted to the Go to Time dialog
	VLC_WM_KEYDOWN = 0x0100,
	VLC_WM_KEYUP   = 0x0101,
	VLC_VK_TAB     = 0x09,
	VLC_VK_HOME    = 0x24,
	VLC_VK_DELETE  = 0x2E,
	VLC_VK_NUMPAD0 = 0x60,
	VLC_SC_TAB     = 0x0F,
	VLC_SC_HOME    = 0x47,
	VLC_SC_DELETE  = 0x53,

	; MSAA object of a window, and the mouse wheel message that scrolls the playlist
	VLC_OBJID_CLIENT    = -4,
	VLC_WM_MOUSEWHEEL   = 0x020A,
	VLC_WHEEL_NOTCH     = 7864320,

	; Character classes for Qt editable text word navigation
	VLC_ALPHANUM = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ",
	VLC_PUNCTUATION = "!\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~"

Globals
	; JAWS UIA Script API objects
	object g_oUIA,
	object g_oUIAEvents,
	handle g_hEventMainWnd,
	handle g_hMainWndCache,
	collection g_colCachedControls,
	handle g_hControlsCacheWnd,
	int g_iControlsCacheTick,

	; Playback control navigation & state tracking
	int g_iTpItemIndex,
	int g_bAnchoredPlaylist,
	int g_bIsRecording,
	int g_bIsFullscreen,
	int g_bFullscreenBefore,
	int g_bFullscreenFromKeyF,
	int g_iLoopMode,
	int g_bRepeatCheckedBefore,
	int g_iLastLoopTick,
	int g_bLastShuffleState,
	int g_iLastShuffleTick,
	int g_bIsMuted,
	int g_bMuteDescWasUnmute,
	int g_iLastMuteTick,
	string g_sLastSpeed,
	int g_bReportTimeAndVolume,
	string g_sLastSpinValue,
	int g_iTimeLayerUntilTick,

	; Scheduled callback handles
	int g_iSeekTimer,
	int g_iVolumeTimer,
	int g_iRepeatTimer,
	int g_iShuffleTimer,
	int g_iSpeedTimer,
	int g_iRecordTimer,
	int g_iMuteTimer,
	int g_iPlaylistTimer,
	int g_iFullscreenTimer,
	int g_iPlPasteTimer,

	; Accessible playlist multi-selection & Cut/Paste drag-and-drop state
	string g_sPlSelectedRows,
	int g_iPlSelectionAnchor,
	string g_sPlCutRows,
	collection g_colPlCutSigs,
	collection g_colPlCutIdx,
	int g_iPlCutCount,
	int g_bPlPasteAfter,
	int g_iPlDragToggleOffset,
	handle g_hPlWnd,
	object g_oPlTable,
	handle g_hPlTableWnd,
	string g_sPlVolumeBefore,
	int g_iPlVolumeTimer,

	; Qt5 Editable Text virtual caret & selection state
	int g_iFakeCaret,
	int g_iStartSelection,
	string g_sLastEditValue,
	string g_sLastEditIdentity,
	string g_sTypeBuffer,

	; Go to Time dialog (Control+T): VLC exposes neither the name nor the value
	; of its time field, so the script keeps the time itself
	handle g_hGoToWnd,
	int g_iGoToPart,
	int g_iGoToHours,
	int g_iGoToMinutes,
	int g_iGoToSeconds,
	int g_iGoToFirstDigit,
	int g_bGoToChanged,
	int g_iGoToTimer
