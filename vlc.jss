; =============================================================================
; VLC Media Player 3.x JAWS Scripts (vlc.jss)
;
; Accessibility scripts for VLC Media Player 3.x, including:
;   1. Playback controls Tab / Shift+Tab navigation & Enter activation
;   2. Status bar readout (track title, elapsed/total time, playing, modes)
;   3. Seeking elapsed time announcements (all VLC seek keystrokes)
;   4. Volume change announcements
;   5. Repeat (L) and Shuffle (R) state announcements
;   6. Recording (Shift+R + UIA state-change listener) announcements
;   7. Playback speed change announcements (UIA Name event + hotkey fallback)
;   8. Bring layered panels/dialogs & anchored playlist to front (Ctrl+Tab)
;   9. Recovery focus to playback controls (JAWSKey+F5) & stuck menu Escape
;  10. HTML tag stripping from Qt5 descriptions/help text
;  11. Dialog, layered pane, and embedded window announcements
;  12. Spin button value focus & change announcements
;  13. Media Information dialog Tab/Shift+Tab navigation & label association
;  14. Playlist item scrolling/selection navigation
;  15. Qt5 Editable Text virtual caret, word, selection & Braille tracking
;  16. Persistent verbosity toggle (JAWSKey+Shift+V) & Hotkey/Screen Help
;  17. Go to Time dialog (Ctrl+T) hours, minutes & seconds entry
; =============================================================================

Include "hjconst.jsh"
Include "hjglobal.jsh"
Include "common.jsm"
Include "UIA.jsh"
Import "UIA.jsd"
Include "vlc.jsh"
Include "vlc.jsm"

; =============================================================================
; SECTION 1: Core Timer & UIA Initialization Helpers
; =============================================================================

Void Function CancelAllVlcTimers ()
	if g_iSeekTimer then
		UnscheduleFunction (g_iSeekTimer)
		g_iSeekTimer = 0
	endIf
	if g_iVolumeTimer then
		UnscheduleFunction (g_iVolumeTimer)
		g_iVolumeTimer = 0
	endIf
	if g_iRepeatTimer then
		UnscheduleFunction (g_iRepeatTimer)
		g_iRepeatTimer = 0
	endIf
	if g_iShuffleTimer then
		UnscheduleFunction (g_iShuffleTimer)
		g_iShuffleTimer = 0
	endIf
	if g_iSpeedTimer then
		UnscheduleFunction (g_iSpeedTimer)
		g_iSpeedTimer = 0
	endIf
	if g_iRecordTimer then
		UnscheduleFunction (g_iRecordTimer)
		g_iRecordTimer = 0
	endIf
	if g_iMuteTimer then
		UnscheduleFunction (g_iMuteTimer)
		g_iMuteTimer = 0
	endIf
	if g_iPlaylistTimer then
		UnscheduleFunction (g_iPlaylistTimer)
		g_iPlaylistTimer = 0
	endIf
	if g_iFullscreenTimer then
		UnscheduleFunction (g_iFullscreenTimer)
		g_iFullscreenTimer = 0
	endIf
	if g_iPlPasteTimer then
		UnscheduleFunction (g_iPlPasteTimer)
		g_iPlPasteTimer = 0
	endIf
EndFunction

Void Function ResetPlaylistSelection ()
	g_sPlSelectedRows = ""
	g_iPlSelectionAnchor = -1
	g_sPlCutRows = ""
	g_colPlCutSigs = new collection
	g_colPlCutIdx = new collection
	g_iPlCutCount = 0
	g_bPlPasteAfter = FALSE
EndFunction

Int Function EnsureUIA ()
	; JAWS provides built-in FSUIAGet*/FSUIACreate* functions backed by its
	; pre-initialized global UIA instance. Keeping EnsureUIA() returning TRUE
	; guarantees compatibility across all helper functions.
	return TRUE
EndFunction

; =============================================================================
; SECTION 2: String & Formatting Utilities
; =============================================================================

String Function TrimString (string sText)
	return StringTrimLeadingBlanks (StringTrimTrailingBlanks (sText))
EndFunction

String Function CleanMenuItemName (string sName)
	var
		string sOut,
		int iTabPos

	sOut = StringReplaceSubstrings (sName, "&", "")
	iTabPos = StringContains (sOut, "\t")
	if iTabPos > 0 then
		sOut = SubString (sOut, 1, iTabPos - 1)
	endIf
	return TrimString (sOut)
EndFunction

String Function StripHtmlTags (string sText)
	; Removes <style>...</style> blocks and HTML tags from VLC Qt5 descriptions
	var
		string sWork,
		string sLower,
		int iStart,
		int iEnd,
		int iLen

	if StringIsBlank (sText) then
		return ""
	endIf

	sWork = sText
	if !StringContains (sWork, "<") then
		return TrimString (sWork)
	endIf

	; Remove <style ...>...</style> sections first
	sLower = StringLower (sWork)
	iStart = StringContains (sLower, "<style")
	while iStart > 0
		iEnd = StringContains (SubString (sLower, iStart, StringLength (sLower) - iStart + 1), "</style>")
		if iEnd > 0 then
			iLen = iEnd + 7
			sWork = SubString (sWork, 1, iStart - 1) + SubString (sWork, iStart + iLen, StringLength (sWork) - (iStart + iLen) + 1)
			sLower = StringLower (sWork)
			iStart = StringContains (sLower, "<style")
		else
			iStart = 0
		endIf
	endWhile

	; Remove remaining <...> tags
	iStart = StringContains (sWork, "<")
	while iStart > 0
		iEnd = StringContains (SubString (sWork, iStart, StringLength (sWork) - iStart + 1), ">")
		if iEnd > 0 then
			sWork = SubString (sWork, 1, iStart - 1) + " " + SubString (sWork, iStart + iEnd, StringLength (sWork) - (iStart + iEnd) + 1)
			iStart = StringContains (sWork, "<")
		else
			iStart = 0
		endIf
	endWhile

	; Decode common HTML entities
	sWork = StringReplaceSubstrings (sWork, "&nbsp;", " ")
	sWork = StringReplaceSubstrings (sWork, "&amp;", "&")
	sWork = StringReplaceSubstrings (sWork, "&lt;", "<")
	sWork = StringReplaceSubstrings (sWork, "&gt;", ">")
	sWork = StringReplaceSubstrings (sWork, "&quot;", "\"")
	sWork = StringReplaceSubstrings (sWork, "  ", " ")

	return TrimString (sWork)
EndFunction

Int Function IsDigitsOnly (string sText)
	var
		int i,
		int iLen,
		string sCh

	iLen = StringLength (sText)
	if iLen == 0 then
		return FALSE
	endIf
	i = 1
	while i <= iLen
		sCh = SubString (sText, i, 1)
		if !StringContains ("0123456789", sCh) then
			return FALSE
		endIf
		i = i + 1
	endWhile
	return TRUE
EndFunction

Int Function HasAnyDigit (string sText)
	var
		int i,
		int iLen,
		string sCh

	iLen = StringLength (sText)
	i = 1
	while i <= iLen
		sCh = SubString (sText, i, 1)
		if StringContains ("0123456789", sCh) then
			return TRUE
		endIf
		i = i + 1
	endWhile
	return FALSE
EndFunction

Int Function IsSpeedString (string sText)
	var
		string sClean,
		string sNumPart,
		int iLen

	sClean = StringLower (TrimString (sText))
	iLen = StringLength (sClean)
	if iLen < 2 then
		return FALSE
	endIf
	if StringRight (sClean, 1) != "x" then
		return FALSE
	endIf
	sNumPart = StringReplaceSubstrings (SubString (sClean, 1, iLen - 1), ".", "")
	return IsDigitsOnly (sNumPart)
EndFunction

Void Function SpeakSpeedValue (string sSpeed)
	var
		string sClean,
		string sMsg

	sClean = TrimString (sSpeed)
	if StringIsBlank (sClean) then
		sClean = "1.00x"
	endIf
	if StringLower (sClean) == "1.00x" || StringLower (sClean) == "1.0x" || StringLower (sClean) == "1x" then
		sMsg = FormatString (msgNormalSpeed, sClean)
	else
		sMsg = FormatString (msgSpeed, sClean)
	endIf
	SayMessage (OT_STATUS, sMsg)
	BrailleMessage (sMsg)
EndFunction

String Function ComposeTime (string sRawTime)
	; Converts hh:mm:ss or mm:ss to spoken "h hours m minutes s seconds"
	var
		string sClean,
		int iSegments,
		string sH,
		string sM,
		string sS,
		int iHours,
		int iMinutes,
		int iSeconds,
		string sOut

	sClean = TrimString (sRawTime)
	if StringIsBlank (sClean) then
		return ""
	endIf

	iSegments = StringSegmentCount (sClean, ":")
	if iSegments == 3 then
		sH = TrimString (StringSegment (sClean, ":", 1))
		sM = TrimString (StringSegment (sClean, ":", 2))
		sS = TrimString (StringSegment (sClean, ":", 3))
		if !IsDigitsOnly (sH) || !IsDigitsOnly (sM) || !IsDigitsOnly (sS) then
			return ""
		endIf
		iHours = StringToInt (sH)
		iMinutes = StringToInt (sM)
		iSeconds = StringToInt (sS)
		if iHours > 1 then
			sOut = FormatString (msgHoursPlural, IntToString (iHours))
		else
			sOut = FormatString (msgHourSingular, IntToString (iHours))
		endIf
	elif iSegments == 2 then
		sM = TrimString (StringSegment (sClean, ":", 1))
		sS = TrimString (StringSegment (sClean, ":", 2))
		if !IsDigitsOnly (sM) || !IsDigitsOnly (sS) then
			return ""
		endIf
		iMinutes = StringToInt (sM)
		iSeconds = StringToInt (sS)
		sOut = ""
	else
		return ""
	endIf

	if iMinutes > 0 then
		if iMinutes > 1 then
			sOut = sOut + FormatString (msgMinutesPlural, IntToString (iMinutes))
		else
			sOut = sOut + FormatString (msgMinuteSingular, IntToString (iMinutes))
		endIf
	endIf

	if iSeconds > 1 then
		sOut = sOut + FormatString (msgSecondsPlural, IntToString (iSeconds))
	else
		sOut = sOut + FormatString (msgSecondSingular, IntToString (iSeconds))
	endIf

	return TrimString (sOut)
EndFunction

; =============================================================================
; SECTION 4: UIA Tree Helpers & VLC Window / Control Identification
; =============================================================================

Object Function GetUIAElementForHandle (handle hWnd)
	if !hWnd then
		return Null ()
	endIf
	return FSUIAGetElementFromHandle (hWnd)
EndFunction

Object Function GetFocusedUIAElement ()
	return FSUIAGetFocusedElement ()
EndFunction

Object Function GetParentElement (object oElem)
	if !oElem then
		return Null ()
	endIf
	return FSUIAGetParentOfElement (oElem)
EndFunction

Object Function GetNthChildElement (object oParent, int iZeroBasedIndex)
	var
		object oChildren

	if !oParent then
		return Null ()
	endIf
	oChildren = oParent.FindAll (TreeScope_Children, FSUIACreateTrueCondition ())
	if !oChildren then
		return Null ()
	endIf
	if iZeroBasedIndex < 0 || iZeroBasedIndex >= oChildren.Count then
		return Null ()
	endIf
	return oChildren (iZeroBasedIndex)
EndFunction

Object Function GetNextSiblingElement (object oElem)
	if !oElem then
		return Null ()
	endIf
	return FSUIAGetNextSiblingOfElement (oElem)
EndFunction

Object Function GetPreviousSiblingElement (object oElem)
	if !oElem then
		return Null ()
	endIf
	return FSUIAGetPriorSiblingOfElement (oElem)
EndFunction

Int Function GetLegacyState (object oElem)
	var
		object oLegacy

	if !oElem then
		return 0
	endIf
	oLegacy = oElem.GetLegacyIAccessiblePattern ()
	if oLegacy then
		return oLegacy.State
	endIf
	return 0
EndFunction

Int Function GetLegacyRole (object oElem)
	var
		object oLegacy

	if !oElem then
		return 0
	endIf
	oLegacy = oElem.GetLegacyIAccessiblePattern ()
	if oLegacy then
		return oLegacy.Role
	endIf
	return 0
EndFunction

String Function GetElementDescription (object oElem)
	var
		string sDesc,
		object oLegacy

	if !oElem then
		return ""
	endIf
	oLegacy = oElem.GetLegacyIAccessiblePattern ()
	if oLegacy then
		sDesc = oLegacy.Description
	endIf
	if StringIsBlank (sDesc) then
		sDesc = oElem.HelpText
	endIf
	return StripHtmlTags (sDesc)
EndFunction

String Function GetElementValue (object oElem)
	var
		string sVal,
		object oValPat,
		object oLegacy

	if !oElem then
		return ""
	endIf
	oValPat = oElem.GetValuePattern ()
	if oValPat then
		sVal = oValPat.Value
	endIf
	if StringIsBlank (sVal) then
		oLegacy = oElem.GetLegacyIAccessiblePattern ()
		if oLegacy then
			sVal = oLegacy.Value
		endIf
	endIf
	return sVal
EndFunction

Int Function IsElementVisibleAndEnabled (object oElem)
	var
		int iState

	if !oElem then
		return FALSE
	endIf
	if !oElem.IsEnabled then
		return FALSE
	endIf
	if oElem.IsOffscreen then
		return FALSE
	endIf
	iState = GetLegacyState (oElem)
	if (iState & VLC_MSAA_STATE_INVISIBLE) || (iState & VLC_MSAA_STATE_UNAVAILABLE) then
		return FALSE
	endIf
	return TRUE
EndFunction

Int Function IsElementCheckedOrPressed (object oElem)
	var
		object oToggle,
		int iState

	if !oElem then
		return FALSE
	endIf
	oToggle = oElem.GetTogglePattern ()
	if oToggle then
		if oToggle.ToggleState == ToggleState_On then
			return TRUE
		endIf
	endIf
	iState = GetLegacyState (oElem)
	if (iState & VLC_MSAA_STATE_CHECKED) || (iState & VLC_MSAA_STATE_PRESSED) then
		return TRUE
	endIf
	return FALSE
EndFunction

Int Function IsElementChecked (object oElem)
	var
		object oToggle,
		int iState

	if !oElem then
		return FALSE
	endIf
	oToggle = oElem.GetTogglePattern ()
	if oToggle then
		if oToggle.ToggleState == ToggleState_On then
			return TRUE
		endIf
	endIf
	iState = GetLegacyState (oElem)
	if (iState & VLC_MSAA_STATE_CHECKED) then
		return TRUE
	endIf
	return FALSE
EndFunction

Int Function IsMainWindowElement (object oElem)
	var
		object oMenuBar,
		string sName

	if !oElem then
		return FALSE
	endIf
	if oElem.ClassName != VLC_CLASS_MAIN then
		return FALSE
	endIf
	; In VLC 3.x UIA, child 0 is TitleBar and child 1 is the application MenuBar.
	; Searching TreeScope_Children finds only the main window's direct MenuBar
	; (ignoring dialogs like Preferences or Media Info, which have no MenuBar).
	oMenuBar = oElem.FindFirst (TreeScope_Children, FSUIACreateIntPropertyCondition (UIA_ControlTypePropertyId, UIA_MenuBarControlTypeId))
	if oMenuBar then
		return TRUE
	endIf
	; Fallback for Minimal Interface / Fullscreen mode where MenuBar may be hidden
	sName = StringLower (oElem.Name)
	if StringContains (sName, "vlc media player") then
		return TRUE
	endIf
	return FALSE
EndFunction

Handle Function GetVlcMainWindowHandle ()
	var
		handle hFg,
		handle hApp,
		object oEl

	hFg = GetForegroundWindow ()
	if hFg && hFg == g_hMainWndCache then
		return hFg
	endIf
	if hFg && GetWindowClass (hFg) == VLC_CLASS_MAIN then
		oEl = GetUIAElementForHandle (hFg)
		if IsMainWindowElement (oEl) then
			return hFg
		endIf
	endIf

	hApp = GetAppMainWindow (GetFocus ())
	if hApp && GetWindowClass (hApp) == VLC_CLASS_MAIN then
		oEl = GetUIAElementForHandle (hApp)
		if IsMainWindowElement (oEl) then
			return hApp
		endIf
	endIf

	return Null ()
EndFunction

Int Function IsInMenu ()
	var
		object oFocus,
		int iType,
		int iRole,
		handle hFocus

	if MenusActive () then
		return TRUE
	endIf
	hFocus = GetFocus ()
	if GetWindowClass (hFocus) == VLC_CLASS_POPUPMENU then
		return TRUE
	endIf
	oFocus = GetFocusedUIAElement ()
	if oFocus then
		iType = oFocus.ControlType
		iRole = GetLegacyRole (oFocus)
		if iType == UIA_MenuItemControlTypeId || iType == UIA_MenuControlTypeId
		|| iRole == VLC_MSAA_ROLE_MENUITEM || iRole == VLC_MSAA_ROLE_MENUPOPUP then
			return TRUE
		endIf
	endIf
	return FALSE
EndFunction

Int Function IsStatusBarElement (object oElem)
	var
		object oChildren,
		object oLast

	if !oElem then
		return FALSE
	endIf
	if oElem.ControlType == UIA_StatusBarControlTypeId || GetLegacyRole (oElem) == VLC_MSAA_ROLE_STATUSBAR then
		return TRUE
	endIf
	if oElem.ClassName == VLC_CLASS_MAIN && EnsureUIA () then
		oChildren = oElem.FindAll (TreeScope_Children, FSUIACreateTrueCondition ())
		if oChildren && oChildren.Count >= 3 then
			oLast = oChildren (oChildren.Count - 1)
			if oLast && (oLast.ControlType == UIA_TextControlTypeId || GetLegacyRole (oLast) == VLC_MSAA_ROLE_STATICTEXT) then
				return TRUE
			endIf
		endIf
	endIf
	return FALSE
EndFunction

Object Function GetStatusBarElement (object oMain)
	var
		object oChild,
		object oFound,
		object oChildren,
		int i

	if !oMain || !EnsureUIA () then
		return Null ()
	endIf

	; Primary: NVDA path self.getChild(1)
	oChild = GetNthChildElement (oMain, 1)
	if IsStatusBarElement (oChild) then
		return oChild
	endIf

	; Fallback 1: UIA StatusBar control type among children
	oFound = oMain.FindFirst (TreeScope_Children, FSUIACreateIntPropertyCondition (UIA_ControlTypePropertyId, UIA_StatusBarControlTypeId))
	if oFound then
		return oFound
	endIf

	; Fallback 2: scan direct children for VLC's 3-to-4-part status bar pane
	oChildren = oMain.FindAll (TreeScope_Children, FSUIACreateTrueCondition ())
	if oChildren then
		i = 0
		while i < oChildren.Count
			if IsStatusBarElement (oChildren (i)) then
				return oChildren (i)
			endIf
			i = i + 1
		endWhile
	endIf

	return Null ()
EndFunction

Object Function GetVlcCentralPane (object oMain)
	var
		object oChildren,
		object oChild,
		object oFallback,
		object oBtnCond,
		object oSliderCond,
		int i,
		int iType

	if !oMain then
		return Null ()
	endIf

	oChildren = oMain.FindAll (TreeScope_Children, FSUIACreateTrueCondition ())
	if !oChildren then
		return Null ()
	endIf

	oBtnCond = FSUIACreateIntPropertyCondition (UIA_ControlTypePropertyId, UIA_ButtonControlTypeId)
	oSliderCond = FSUIACreateIntPropertyCondition (UIA_ControlTypePropertyId, UIA_SliderControlTypeId)
	oFallback = Null ()

	; When a video is playing in VLC 3.x, UIA exposes the video output window as a sibling
	; child of oMain alongside the Qt5 central pane. Skip TitleBar/MenuBar/StatusBar and
	; pick the child that actually contains playback controls (Buttons or Seek/Volume Slider).
	i = oChildren.Count - 1
	while i >= 0
		oChild = oChildren (i)
		iType = oChild.ControlType
		if iType != UIA_TitleBarControlTypeId
		&& iType != UIA_MenuBarControlTypeId
		&& !IsStatusBarElement (oChild) then
			if !oFallback then
				oFallback = oChild
			endIf
			if oChild.FindFirst (TreeScope_Descendants, oBtnCond)
			|| oChild.FindFirst (TreeScope_Descendants, oSliderCond) then
				return oChild
			endIf
		endIf
		i = i - 1
	endWhile

	return oFallback
EndFunction

Object Function GetPlaylistPanel (object oMain)
	; In VLC 3.x UIA, the anchored playlist lives inside CentralPane child 0 (Pane)
	; whenever toggled open (Ctrl+L) and contains a Tree (playlist/sources) or Edit (search box).
	var
		object oCentral,
		object oPane,
		object oTree,
		object oEdit

	if !oMain then
		return Null ()
	endIf

	oCentral = GetVlcCentralPane (oMain)
	if !oCentral then
		return Null ()
	endIf

	oPane = GetNthChildElement (oCentral, 0)
	if !oPane then
		return Null ()
	endIf

	; Fast-path: when anchored playlist is closed, child 0 has no children
	if !GetNthChildElement (oPane, 0) then
		return Null ()
	endIf

	oTree = oPane.FindFirst (TreeScope_Descendants, FSUIACreateIntPropertyCondition (UIA_ControlTypePropertyId, UIA_TreeControlTypeId))
	if oTree && IsElementVisibleAndEnabled (oTree) then
		return oPane
	endIf

	oEdit = oPane.FindFirst (TreeScope_Descendants, FSUIACreateIntPropertyCondition (UIA_ControlTypePropertyId, UIA_EditControlTypeId))
	if oEdit && IsElementVisibleAndEnabled (oEdit) then
		return oPane
	endIf

	return Null ()
EndFunction

Int Function IsAnchoredPlaylistVisible (object oMain)
	if GetPlaylistPanel (oMain) then
		return TRUE
	endIf
	return FALSE
EndFunction

Int Function IsInsidePlaylistPanel (object oElem)
	var
		handle hMain,
		object oMain,
		object oPlaylist,
		object oCur,
		int iDepth,
		string sName

	if !oElem then
		return FALSE
	endIf

	hMain = GetVlcMainWindowHandle ()
	if hMain then
		oMain = GetUIAElementForHandle (hMain)
		oPlaylist = GetPlaylistPanel (oMain)
	endIf

	oCur = oElem
	iDepth = 0
	while oCur && iDepth < 12
		sName = oCur.Name
		if sName == VLC_WND_PLAYLIST || sName == VLC_WND_STANDARD_PL then
			return TRUE
		endIf
		if oPlaylist && FSUIACompareElements (oCur, oPlaylist) then
			return TRUE
		endIf
		oCur = GetParentElement (oCur)
		iDepth = iDepth + 1
	endWhile
	return FALSE
EndFunction

Int Function IsHwndFullscreen (handle hWnd)
	var
		string sClass,
		int iStyle,
		int iWidth,
		int iHeight

	if !hWnd || !IsWindowVisible (hWnd) then
		return FALSE
	endIf
	sClass = GetWindowClass (hWnd)
	if sClass == VLC_CLASS_TOOL || sClass == VLC_CLASS_POPUPMENU then
		return FALSE
	endIf
	iStyle = GetWindowStyleBits (hWnd)
	if (iStyle & VLC_WS_CAPTION) == VLC_WS_CAPTION then
		return FALSE
	endIf
	iWidth = GetWindowRight (hWnd) - GetWindowLeft (hWnd)
	iHeight = GetWindowBottom (hWnd) - GetWindowTop (hWnd)
	return (iWidth >= 800 && iHeight >= 600)
EndFunction

Int Function IsVlcFullscreen ()
	var
		handle hFg,
		handle hApp,
		handle hMain

	hFg = GetForegroundWindow ()
	if IsHwndFullscreen (hFg) then
		return TRUE
	endIf
	hApp = GetAppMainWindow (GetFocus ())
	if hApp && hApp != hFg && IsHwndFullscreen (hApp) then
		return TRUE
	endIf
	hMain = GetVlcMainWindowHandle ()
	if hMain && hMain != hFg && hMain != hApp && IsHwndFullscreen (hMain) then
		return TRUE
	endIf
	return FALSE
EndFunction

Int Function IsVlcMainPlaybackWindow ()
	; True when focus is on VLC's main playback canvas (not in a dialog, menu,
	; anchored playlist mode, edit box, list/tree, combo box, spin button, etc.)
	var
		handle hFg,
		object oMain,
		object oFocus,
		int iType,
		int iRole

	if UserBufferIsActive () || IsInMenu () then
		return FALSE
	endIf

	hFg = GetForegroundWindow ()
	if !hFg || GetWindowClass (hFg) != VLC_CLASS_MAIN then
		return FALSE
	endIf

	; Fast-path: reuse validated main window handle to avoid repeating MenuBar UIA lookup
	if hFg != g_hMainWndCache then
		oMain = GetUIAElementForHandle (hFg)
		if !IsMainWindowElement (oMain) then
			return FALSE
		endIf
		g_hMainWndCache = hFg
		g_bAnchoredPlaylist = IsAnchoredPlaylistVisible (oMain)
	endIf

	; When VLC's anchored Playlist view (Ctrl+L) is open inside the main window,
	; let Tab/Shift+Tab/Arrows/Enter navigate the Playlist controls natively.
	if g_bAnchoredPlaylist then
		return FALSE
	endIf

	oFocus = GetFocusedUIAElement ()
	if !oFocus then
		return TRUE
	endIf

	iType = oFocus.ControlType
	iRole = GetLegacyRole (oFocus)

	if iType == UIA_EditControlTypeId
	|| iType == UIA_ListControlTypeId
	|| iType == UIA_ListItemControlTypeId
	|| iType == UIA_TreeControlTypeId
	|| iType == UIA_TreeItemControlTypeId
	|| iType == UIA_HeaderControlTypeId
	|| iType == UIA_SplitButtonControlTypeId
	|| iType == UIA_DataGridControlTypeId
	|| iType == UIA_DataItemControlTypeId
	|| iType == UIA_ComboBoxControlTypeId
	|| iType == UIA_SpinnerControlTypeId
	|| iType == UIA_TabItemControlTypeId
	|| iType == UIA_MenuItemControlTypeId
	|| iType == UIA_MenuControlTypeId
	|| iRole == VLC_MSAA_ROLE_LISTITEM
	|| iRole == VLC_MSAA_ROLE_SPINBUTTON then
		return FALSE
	endIf

	return TRUE
EndFunction

; =============================================================================
; SECTION 4B: UIA Event Listeners & Script Lifecycle
; =============================================================================

Void Function DetachVlcUIAEvents ()
	if g_oUIAEvents then
		g_oUIAEvents = Null ()
	endIf
	g_hEventMainWnd = Null ()
EndFunction

Void Function AttachVlcUIAEvents ()
	var
		handle hMain,
		object oMain,
		object oStatusBar

	hMain = GetVlcMainWindowHandle ()
	if !hMain then
		return
	endIf
	if hMain == g_hEventMainWnd && g_oUIAEvents then
		return
	endIf

	DetachVlcUIAEvents ()
	if !EnsureUIA () then
		return
	endIf

	g_oUIAEvents = CreateObjectEx ("FreedomSci.UIA", 0, "UIAScriptAPI.x.manifest")
	if !g_oUIAEvents then
		return
	endIf

	oMain = g_oUIAEvents.GetElementFromHandle (hMain)
	if !oMain then
		g_oUIAEvents = Null ()
		return
	endIf

	if !ComAttachEvents (g_oUIAEvents, "VlcUIA_") then
		g_oUIAEvents = Null ()
		return
	endIf

	; Listen for playback speed updates on StatusBar descendants (Name changes)
	oStatusBar = GetStatusBarElement (oMain)
	if oStatusBar then
		g_oUIAEvents.AddPropertyChangedEventHandler (UIA_NamePropertyId, oStatusBar, TreeScope_Descendants)
	else
		g_oUIAEvents.AddPropertyChangedEventHandler (UIA_NamePropertyId, oMain, TreeScope_Descendants)
	endIf

	; Listen for Record state changes (ToggleState and LegacyIAccessible State)
	g_oUIAEvents.AddPropertyChangedEventHandler (UIA_ToggleToggleStatePropertyId, oMain, TreeScope_Descendants)
	g_oUIAEvents.AddPropertyChangedEventHandler (UIA_LegacyIAccessibleStatePropertyId, oMain, TreeScope_Descendants)

	g_hEventMainWnd = hMain
EndFunction

Void Function VlcUIA_PropertyChangedEvent (object oElement, int iPropertyId, variant vNewValue)
	var
		string sName,
		string sClean,
		int iControlType,
		int iIsRec,
		object oParent

	if !oElement then
		return
	endIf

	; 1) Speed change detection on StatusBar children (e.g., "1.00x", "1.25x")
	if iPropertyId == UIA_NamePropertyId then
		sName = TrimString (oElement.Name)
		if !StringIsBlank (sName) && IsSpeedString (sName) then
			oParent = GetParentElement (oElement)
			if IsStatusBarElement (oParent) then
				sClean = StringLower (sName)
				if sClean != g_sLastSpeed then
					g_sLastSpeed = sClean
					SpeakSpeedValue (sName)
				endIf
			endIf
		endIf
		return
	endIf

	; 2) Recording state change detection on Record menu item / button / checkbox
	if iPropertyId == UIA_ToggleToggleStatePropertyId || iPropertyId == UIA_LegacyIAccessibleStatePropertyId then
		sName = CleanMenuItemName (oElement.Name)
		if StringLower (sName) == StringLower (msgRecordKeyword) || StringLower (sName) == "record" then
			iControlType = oElement.ControlType
			if iControlType == UIA_MenuItemControlTypeId
			|| iControlType == UIA_CheckBoxControlTypeId
			|| iControlType == UIA_ButtonControlTypeId then
				iIsRec = IsElementCheckedOrPressed (oElement)
				if iIsRec != g_bIsRecording then
					g_bIsRecording = iIsRec
					if g_bIsRecording then
						SayMessage (OT_STATUS, msgRecordingStarted)
						BrailleMessage (msgRecordingStarted)
					else
						SayMessage (OT_STATUS, msgRecordingStopped)
						BrailleMessage (msgRecordingStopped)
					endIf
				endIf
			endIf
		endIf
	endIf
EndFunction

Void Function AutoStartEvent ()
	g_iTpItemIndex = 100
	g_bAnchoredPlaylist = FALSE
	g_bIsRecording = FALSE
	g_iLoopMode = VLC_LOOP_NONE
	g_bRepeatCheckedBefore = FALSE
	g_bIsMuted = FALSE
	g_bMuteDescWasUnmute = FALSE
	g_sLastSpeed = "1.00x"
	g_sLastSpinValue = ""
	g_iSeekTimer = 0
	g_iVolumeTimer = 0
	g_iRepeatTimer = 0
	g_iShuffleTimer = 0
	g_iSpeedTimer = 0
	g_iRecordTimer = 0
	g_iMuteTimer = 0
	g_iPlaylistTimer = 0
	g_iFullscreenTimer = 0
	g_iPlPasteTimer = 0
	g_iPlDragToggleOffset = 0
	ResetPlaylistSelection ()
	g_iFakeCaret = 0
	g_iStartSelection = -1
	g_sLastEditValue = ""
	g_sLastEditIdentity = ""
	g_sTypeBuffer = ""
	g_hEventMainWnd = Null ()
	; This event also runs when switching back to VLC: keep the time entered in
	; a Go to Time dialog that is still open
	if !g_hGoToWnd || !IsWindowVisible (g_hGoToWnd) then
		g_hGoToWnd = Null ()
		g_iGoToPart = VLC_GOTO_HOURS
		g_iGoToHours = 0
		g_iGoToMinutes = 0
		g_iGoToSeconds = 0
		g_iGoToFirstDigit = -1
		g_bGoToChanged = FALSE
	endIf
	g_iGoToTimer = 0

	g_bReportTimeAndVolume = IniReadInteger (VLC_CONFIG_SECTION, VLC_KEY_REPORT_TIME_VOL, TRUE, VLC_CONFIG_FILE)

	EnsureUIA ()
	AttachVlcUIAEvents ()
	AutoStartEvent ()
EndFunction

Void Function AutoFinishEvent ()
	CancelAllVlcTimers ()
	DetachVlcUIAEvents ()
	g_oUIA = Null ()
	AutoFinishEvent ()
EndFunction

; =============================================================================
; SECTION 5: Playback Controls Collection, Navigation & Activation
; =============================================================================

Int Function IsContainerOrIgnoredControl (object oElem)
	var
		int iType,
		int iRole

	if !oElem then
		return TRUE
	endIf
	iType = oElem.ControlType
	iRole = GetLegacyRole (oElem)

	; Keep Image controls that have an accessible description (such as VLC's Mute button)
	if iType == UIA_ImageControlTypeId then
		if !StringIsBlank (GetElementDescription (oElem)) || !StringIsBlank (oElem.Name) then
			return FALSE
		endIf
		return TRUE
	endIf

	if iType == UIA_CustomControlTypeId
	|| iType == UIA_PaneControlTypeId
	|| iType == UIA_GroupControlTypeId
	|| iType == UIA_ToolBarControlTypeId
	|| iType == UIA_SeparatorControlTypeId
	|| iType == UIA_ThumbControlTypeId
	|| iType == UIA_WindowControlTypeId
	|| iType == UIA_TitleBarControlTypeId
	|| iType == UIA_StatusBarControlTypeId
	|| iType == UIA_MenuBarControlTypeId
	|| iType == UIA_TextControlTypeId then
		return TRUE
	endIf

	if iRole == VLC_MSAA_ROLE_GRIP
	|| iRole == VLC_MSAA_ROLE_BORDER
	|| iRole == VLC_MSAA_ROLE_PANE then
		return TRUE
	endIf

	return FALSE
EndFunction

Object Function GetControlsToolbar (object oMain)
	var
		object oCentral,
		object oChildren,
		object oChild,
		object oBtnCond,
		object oSliderCond,
		int i,
		int iMinIdx

	if !oMain || !EnsureUIA () then
		return Null ()
	endIf

	oCentral = GetVlcCentralPane (oMain)
	if !oCentral then
		return Null ()
	endIf

	oChildren = oCentral.FindAll (TreeScope_Children, FSUIACreateTrueCondition ())
	if !oChildren then
		return Null ()
	endIf

	oBtnCond = FSUIACreateIntPropertyCondition (UIA_ControlTypePropertyId, UIA_ButtonControlTypeId)
	oSliderCond = FSUIACreateIntPropertyCondition (UIA_ControlTypePropertyId, UIA_SliderControlTypeId)

	; When anchored playlist is open, child 0 is the playlist pane so skip it;
	; otherwise allow scanning all children from the bottom up in case video playback
	; changes the child count inside oCentral.
	if g_bAnchoredPlaylist && oChildren.Count >= 2 then
		iMinIdx = 1
	else
		iMinIdx = 0
	endIf

	; Prefer the bottom container holding both playback Buttons and the Volume Slider
	i = oChildren.Count - 1
	while i >= iMinIdx
		oChild = oChildren (i)
		if oChild.FindFirst (TreeScope_Descendants, oBtnCond)
		&& oChild.FindFirst (TreeScope_Descendants, oSliderCond) then
			return oChild
		endIf
		i = i - 1
	endWhile

	; Fallback: any bottom container holding playback Buttons
	i = oChildren.Count - 1
	while i >= iMinIdx
		oChild = oChildren (i)
		if oChild.FindFirst (TreeScope_Descendants, oBtnCond) then
			return oChild
		endIf
		i = i - 1
	endWhile

	; Final safety net (e.g. if video playback flattens toolbar children directly under oCentral)
	if !g_bAnchoredPlaylist && oCentral.FindFirst (TreeScope_Descendants, oBtnCond) then
		return oCentral
	endIf

	return Null ()
EndFunction

Void Function InvalidateControlsCache ()
	g_hControlsCacheWnd = Null ()
	g_iControlsCacheTick = 0
EndFunction

Void Function AppendInteractiveChildren (object oContainer, collection colControls, int bRecursive)
	var
		int iScope,
		object oItems,
		object oItem,
		int i,
		int iIdx

	if !oContainer || !EnsureUIA () then
		return
	endIf
	if bRecursive then
		iScope = TreeScope_Descendants
	else
		iScope = TreeScope_Children
	endIf

	oItems = oContainer.FindAll (iScope, FSUIACreateTrueCondition ())
	if !oItems then
		return
	endIf

	i = 0
	while i < oItems.Count
		oItem = oItems (i)
		if !IsContainerOrIgnoredControl (oItem) && IsElementVisibleAndEnabled (oItem) then
			iIdx = CollectionItemCount (colControls)
			colControls [IntToString (iIdx)] = oItem
		endIf
		i = i + 1
	endWhile
EndFunction

Collection Function GetPlaybackControls (object oMain)
	var
		collection colControls,
		object oToolPane

	colControls = new collection
	if !oMain then
		return colControls
	endIf

	; Collect all visible, enabled interactive controls from VLC's playback toolbar
	; (Mute image button, Volume slider, Play/Pause, Previous, Stop, Next, Fullscreen,
	; Extended settings, Toggle playlist, Loop/Repeat checkbox, Random/Shuffle checkbox,
	; plus Advanced Controls like Record/Snapshot/A-B/Frame-by-frame when shown).
	oToolPane = GetControlsToolbar (oMain)
	if oToolPane then
		AppendInteractiveChildren (oToolPane, colControls, TRUE)
	endIf

	return colControls
EndFunction

Collection Function GetCachedPlaybackControls (handle hMain, object oMain)
	var
		int iNow,
		object oFirst

	iNow = GetTickCount ()
	if g_colCachedControls && CollectionItemCount (g_colCachedControls) > 0
	&& g_hControlsCacheWnd == hMain
	&& g_iControlsCacheTick > 0 && (iNow - g_iControlsCacheTick) >= 0
	&& (iNow - g_iControlsCacheTick) < 2000 then
		oFirst = g_colCachedControls ["0"]
		if oFirst && IsElementVisibleAndEnabled (oFirst) then
			return g_colCachedControls
		endIf
	endIf

	g_colCachedControls = GetPlaybackControls (oMain)
	if CollectionItemCount (g_colCachedControls) > 0 then
		g_hControlsCacheWnd = hMain
		g_iControlsCacheTick = iNow
	else
		InvalidateControlsCache ()
	endIf
	return g_colCachedControls
EndFunction

String Function GetSpokenControlText (object oCtrl)
	var
		string sName,
		string sDesc,
		string sType,
		string sState,
		string sVal,
		string sOut

	if !oCtrl then
		return ""
	endIf

	sName = StripHtmlTags (oCtrl.Name)
	sDesc = GetElementDescription (oCtrl)
	sType = TrimString (oCtrl.LocalizedControlType)
	sVal = TrimString (GetElementValue (oCtrl))

	; Format VLC's unlabeled volume slider nicely (e.g. "Volume slider 100%")
	if oCtrl.ControlType == UIA_SliderControlTypeId && StringIsBlank (sName) && StringIsBlank (sDesc) && !StringIsBlank (sVal) then
		if !StringContains (sVal, "%") then
			sVal = sVal + "%"
		endIf
		return FormatString (msgVolume, sVal) + " " + sType
	endIf

	if !StringIsBlank (sName) then
		sOut = sName
		if !StringIsBlank (sDesc) && StringLower (sDesc) != StringLower (sName) then
			sOut = sOut + ", " + sDesc
		endIf
	elif !StringIsBlank (sDesc) then
		sOut = sDesc
	endIf

	if !StringIsBlank (sType) then
		if !StringIsBlank (sOut) then
			sOut = sOut + " " + sType
		else
			sOut = sType
		endIf
	endIf

	if !StringIsBlank (sVal) then
		sOut = sOut + " " + sVal
	endIf

	; Speak checked/unchecked state for checkboxes or toggle buttons
	if oCtrl.ControlType == UIA_CheckBoxControlTypeId
	|| GetLegacyRole (oCtrl) == VLC_MSAA_ROLE_CHECKBUTTON
	|| oCtrl.GetTogglePattern () then
		if IsElementChecked (oCtrl) then
			sState = msgChecked
		else
			sState = msgUnchecked
		endIf
		sOut = sOut + " " + sState
	elif (GetLegacyState (oCtrl) & VLC_MSAA_STATE_PRESSED) then
		sOut = sOut + " " + msgPressed
	endIf

	return TrimString (sOut)
EndFunction

Void Function MoveToPlaybackItem (int iTargetIndex)
	var
		handle hMain,
		object oMain,
		collection colControls,
		int iCount,
		int iIdx,
		object oCtrl,
		string sSpeech

	hMain = GetVlcMainWindowHandle ()
	if !hMain then
		if IsVlcFullscreen () then
			SayMessage (OT_STATUS, msgNoControlsExitFullScreen)
			BrailleMessage (msgNoControlsExitFullScreen)
		else
			SayMessage (OT_ERROR, msgNoControlsAvailable)
		endIf
		return
	endIf
	oMain = GetUIAElementForHandle (hMain)
	colControls = GetCachedPlaybackControls (hMain, oMain)
	iCount = CollectionItemCount (colControls)

	if iCount == 0 then
		if IsVlcFullscreen () then
			SayMessage (OT_STATUS, msgNoControlsExitFullScreen)
			BrailleMessage (msgNoControlsExitFullScreen)
		else
			SayMessage (OT_ERROR, msgNoControlsAvailable)
		endIf
		return
	endIf

	iIdx = iTargetIndex
	if iIdx >= iCount then
		iIdx = 0
	endIf
	if iIdx < 0 then
		iIdx = iCount - 1
	endIf

	oCtrl = colControls [IntToString (iIdx)]
	g_iTpItemIndex = iIdx

	sSpeech = GetSpokenControlText (oCtrl)
	if !StringIsBlank (sSpeech) then
		SayMessage (OT_CONTROL_NAME, sSpeech)
		BrailleMessage (sSpeech)
	endIf
EndFunction

Int Function ClickUIAElement (object oElem, int bRightButton)
	var
		int x,
		int y,
		int bGotPoint,
		object oRect

	if !oElem || !IsElementVisibleAndEnabled (oElem) then
		return FALSE
	endIf

	bGotPoint = oElem.GetClickablePoint (IntRef (x), IntRef (y))
	if !bGotPoint then
		oRect = oElem.BoundingRectangle
		if oRect && oRect.right > oRect.left && oRect.bottom > oRect.top then
			x = (oRect.left + oRect.right) / 2
			y = (oRect.top + oRect.bottom) / 2
			bGotPoint = TRUE
		endIf
	endIf

	if !bGotPoint then
		return FALSE
	endIf

	SaveCursor ()
	JAWSCursor ()
	MoveTo (x, y)
	if bRightButton then
		RightMouseButton ()
	else
		LeftMouseButton ()
	endIf
	RestoreCursor ()
	return TRUE
EndFunction

Int Function InvokeUIAElement (object oElem)
	var
		object oInvoke,
		object oToggle,
		object oLegacy

	if !oElem then
		return FALSE
	endIf

	oToggle = oElem.GetTogglePattern ()
	if oToggle then
		oToggle.Toggle ()
		return TRUE
	endIf

	oInvoke = oElem.GetInvokePattern ()
	if oInvoke then
		oInvoke.Invoke ()
		return TRUE
	endIf

	oLegacy = oElem.GetLegacyIAccessiblePattern ()
	if oLegacy then
		oLegacy.DoDefaultAction ()
		return TRUE
	endIf

	return ClickUIAElement (oElem, FALSE)
EndFunction

; =============================================================================
; SECTION 6: Status Bar, Play State, Volume, Repeat, Shuffle, Record & Speed
; =============================================================================

Object Function GetPlayPauseButton (object oMain)
	var
		object oBtn,
		collection colControls,
		int i,
		int iCount,
		string sCombined

	if !oMain then
		return Null ()
	endIf

	colControls = GetPlaybackControls (oMain)
	iCount = CollectionItemCount (colControls)
	i = 0
	while i < iCount
		oBtn = colControls [IntToString (i)]
		if oBtn.ControlType == UIA_ButtonControlTypeId then
			sCombined = StringLower (oBtn.Name + " " + GetElementDescription (oBtn))
			if StringContains (sCombined, "pause") || StringContains (sCombined, StringLower (msgPauseKeyword))
			|| (StringContains (sCombined, "play") && !StringContains (sCombined, "playlist") && !StringContains (sCombined, "stop")) then
				return oBtn
			endIf
		endIf
		i = i + 1
	endWhile

	return Null ()
EndFunction

Int Function IsVlcPlaying (object oMain)
	var
		object oBtn,
		string sCombined

	oBtn = GetPlayPauseButton (oMain)
	if !oBtn then
		return FALSE
	endIf
	sCombined = oBtn.Name + " " + GetElementDescription (oBtn)
	if StringContains (StringLower (sCombined), StringLower (msgPauseKeyword))
	|| StringContains (StringLower (sCombined), "pause") then
		return TRUE
	endIf
	return FALSE
EndFunction

Object Function GetVolumeDisplayElement (object oMain)
	var
		object oToolPane,
		object oVol,
		object oSliders,
		object oPrev,
		int i

	if !oMain || !EnsureUIA () then
		return Null ()
	endIf

	; Primary: the Slider inside VLC's playback controls toolbar (the Volume slider, Value="0".."200")
	oToolPane = GetControlsToolbar (oMain)
	if oToolPane then
		oVol = oToolPane.FindFirst (TreeScope_Descendants, FSUIACreateIntPropertyCondition (UIA_ControlTypePropertyId, UIA_SliderControlTypeId))
		if oVol then
			return oVol
		endIf
	endIf

	; Fallback: find all Sliders in main window and pick the one next to the Mute image or the last Slider
	oSliders = oMain.FindAll (TreeScope_Descendants, FSUIACreateIntPropertyCondition (UIA_ControlTypePropertyId, UIA_SliderControlTypeId))
	if oSliders && oSliders.Count > 0 then
		i = oSliders.Count - 1
		while i >= 0
			oVol = oSliders (i)
			oPrev = GetPreviousSiblingElement (oVol)
			if oPrev && oPrev.ControlType == UIA_ImageControlTypeId then
				return oVol
			endIf
			i = i - 1
		endWhile
		return oSliders (oSliders.Count - 1)
	endIf

	return Null ()
EndFunction

Object Function GetSeekBarElement (object oMain)
	var
		object oCentral,
		object oChildren,
		object oChild,
		object oTextCond,
		object oSliderCond,
		int i

	if !oMain || !EnsureUIA () then
		return Null ()
	endIf

	oCentral = GetVlcCentralPane (oMain)
	if !oCentral then
		return Null ()
	endIf

	oChildren = oCentral.FindAll (TreeScope_Children, FSUIACreateTrueCondition ())
	if !oChildren then
		return Null ()
	endIf

	oTextCond = FSUIACreateIntPropertyCondition (UIA_ControlTypePropertyId, UIA_TextControlTypeId)
	oSliderCond = FSUIACreateIntPropertyCondition (UIA_ControlTypePropertyId, UIA_SliderControlTypeId)

	; VLC's seek bar is the central child that directly contains [Text (elapsed), Slider, Text (total)]
	i = 0
	while i < oChildren.Count
		oChild = oChildren (i)
		if oChild.FindFirst (TreeScope_Children, oSliderCond) && oChild.FindFirst (TreeScope_Children, oTextCond) then
			return oChild
		endIf
		i = i + 1
	endWhile

	return Null ()
EndFunction

String Function GetStatusBarTimeRaw (object oMain)
	var
		object oStatus,
		object oChildren,
		object oSeekBar,
		object oTexts,
		int i,
		string sName,
		string sElapsed,
		string sTotal

	if !oMain || !EnsureUIA () then
		return ""
	endIf

	; Primary: visible StatusBar (when View -> Status Bar is enabled in VLC)
	oStatus = GetStatusBarElement (oMain)
	if oStatus then
		oChildren = oStatus.FindAll (TreeScope_Children, FSUIACreateTrueCondition ())
		if oChildren then
			i = oChildren.Count - 1
			while i >= 0
				sName = TrimString (oChildren (i).Name)
				if StringContains (sName, "/") then
					return sName
				endIf
				i = i - 1
			endWhile
		endIf
	endIf

	; Fallback: always-visible Seek Bar [0]=Elapsed time, [2]=Total/Remaining time
	oSeekBar = GetSeekBarElement (oMain)
	if oSeekBar then
		oTexts = oSeekBar.FindAll (TreeScope_Children, FSUIACreateIntPropertyCondition (UIA_ControlTypePropertyId, UIA_TextControlTypeId))
		if oTexts && oTexts.Count >= 2 then
			sElapsed = TrimString (oTexts (0).Name)
			sTotal = TrimString (oTexts (oTexts.Count - 1).Name)
			if StringLeft (sTotal, 1) == "-" then
				sTotal = SubString (sTotal, 2, StringLength (sTotal) - 1)
			endIf
			if !StringIsBlank (sElapsed) || !StringIsBlank (sTotal) then
				return sElapsed + "/" + sTotal
			endIf
		endIf
	endIf

	return ""
EndFunction

String Function GetStatusBarTitle (object oMain)
	var
		object oStatus,
		object oChildren,
		int i,
		string sName,
		string sWinTitle,
		string sSuffix,
		int iPos

	if !oMain || !EnsureUIA () then
		return ""
	endIf

	; Primary: visible StatusBar title text (when View -> Status Bar is enabled)
	oStatus = GetStatusBarElement (oMain)
	if oStatus then
		oChildren = oStatus.FindAll (TreeScope_Children, FSUIACreateTrueCondition ())
		if oChildren then
			i = 0
			while i < oChildren.Count
				sName = TrimString (oChildren (i).Name)
				if !StringIsBlank (sName) && !StringContains (sName, "/") && !IsSpeedString (sName) then
					return sName
				endIf
				i = i + 1
			endWhile
		endIf
	endIf

	; Fallback: VLC main window title ("Track Name - VLC media player" vs "VLC media player")
	sWinTitle = TrimString (oMain.Name)
	sSuffix = " - VLC media player"
	iPos = StringContains (StringLower (sWinTitle), StringLower (sSuffix))
	if iPos > 1 then
		return TrimString (SubString (sWinTitle, 1, iPos - 1))
	endIf
	if !StringIsBlank (sWinTitle) && StringLower (sWinTitle) != "vlc media player" then
		return sWinTitle
	endIf

	return ""
EndFunction

String Function GetStatusBarSpeed (object oMain)
	var
		object oStatus,
		object oChildren,
		int i,
		string sName

	oStatus = GetStatusBarElement (oMain)
	if !oStatus || !EnsureUIA () then
		return ""
	endIf

	oChildren = oStatus.FindAll (TreeScope_Children, FSUIACreateTrueCondition ())
	if !oChildren then
		return ""
	endIf

	i = 0
	while i < oChildren.Count
		sName = TrimString (oChildren (i).Name)
		if IsSpeedString (sName) then
			return sName
		endIf
		i = i + 1
	endWhile

	return ""
EndFunction

Int Function GetModeButtonCheckState (object oMain, int iModeType)
	; Returns: 1 = checked, 0 = unchecked, -1 = control not found (e.g. hidden in fullscreen)
	; iModeType: VLC_CHECK_SHUFFLE (1) = Shuffle/Random, VLC_CHECK_REPEAT (2) = Repeat/Loop
	var
		object oToolPane,
		object oCheckBoxes,
		object oCtrl,
		string sInfo,
		int i,
		int iIdx

	if !oMain || !EnsureUIA () then
		return -1
	endIf

	oToolPane = GetControlsToolbar (oMain)
	if !oToolPane then
		return -1
	endIf

	; Fast targeted query: only CheckBox elements in the toolbar (2-4 controls total)
	oCheckBoxes = oToolPane.FindAll (TreeScope_Descendants, FSUIACreateIntPropertyCondition (UIA_ControlTypePropertyId, UIA_CheckBoxControlTypeId))
	if oCheckBoxes && oCheckBoxes.Count > 0 then
		i = 0
		while i < oCheckBoxes.Count
			oCtrl = oCheckBoxes (i)
			sInfo = StringLower (oCtrl.Name + " " + GetElementDescription (oCtrl))
			if iModeType == VLC_CHECK_SHUFFLE then
				if StringContains (sInfo, "random") || StringContains (sInfo, "shuffle") then
					if IsElementCheckedOrPressed (oCtrl) then
						return 1
					endIf
					return 0
				endIf
			elif iModeType == VLC_CHECK_REPEAT then
				if StringContains (sInfo, "loop") || StringContains (sInfo, "repeat") then
					if IsElementCheckedOrPressed (oCtrl) then
						return 1
					endIf
					return 0
				endIf
			endIf
			i = i + 1
		endWhile

		; Fallback: last 2 checkboxes (Repeat, Shuffle)
		if oCheckBoxes.Count >= iModeType then
			iIdx = oCheckBoxes.Count - iModeType
			if IsElementCheckedOrPressed (oCheckBoxes (iIdx)) then
				return 1
			endIf
			return 0
		endIf
	endIf

	return -1
EndFunction

Int Function IsModeButtonChecked (object oMain, int iModeType)
	return (GetModeButtonCheckState (oMain, iModeType) == 1)
EndFunction

Void Function SayElapsedTimeNow ()
	var
		handle hMain,
		object oMain,
		string sRaw,
		string sElapsed,
		string sSpoken

	g_iSeekTimer = 0
	hMain = GetVlcMainWindowHandle ()
	if !hMain then
		return
	endIf
	oMain = GetUIAElementForHandle (hMain)
	sRaw = GetStatusBarTimeRaw (oMain)
	if StringIsBlank (sRaw) then
		return
	endIf

	sElapsed = StringSegment (sRaw, "/", 1)
	sSpoken = ComposeTime (sElapsed)
	if !StringIsBlank (sSpoken) then
		SayMessage (OT_STATUS, sSpoken)
		BrailleMessage (sSpoken)
	endIf
EndFunction

Int Function IsTimeLayerActive ()
	var
		int iNow,
		int iDiff

	if g_iTimeLayerUntilTick == 0 then
		return FALSE
	endIf
	iNow = GetTickCount ()
	iDiff = g_iTimeLayerUntilTick - iNow
	if iDiff > 0 && iDiff <= 3500 then
		return TRUE
	endIf
	g_iTimeLayerUntilTick = 0
	return FALSE
EndFunction

Int Function ParseTimeToSeconds (string sRawTime)
	var
		string sClean,
		int iSegments,
		string sH,
		string sM,
		string sS

	sClean = TrimString (sRawTime)
	if StringLeft (sClean, 1) == "-" then
		sClean = TrimString (StringChopLeft (sClean, 1))
	endIf
	if StringIsBlank (sClean) then
		return -1
	endIf

	iSegments = StringSegmentCount (sClean, ":")
	if iSegments == 3 then
		sH = TrimString (StringSegment (sClean, ":", 1))
		sM = TrimString (StringSegment (sClean, ":", 2))
		sS = TrimString (StringSegment (sClean, ":", 3))
		if !IsDigitsOnly (sH) || !IsDigitsOnly (sM) || !IsDigitsOnly (sS) then
			return -1
		endIf
		return (StringToInt (sH) * 3600) + (StringToInt (sM) * 60) + StringToInt (sS)
	elif iSegments == 2 then
		sM = TrimString (StringSegment (sClean, ":", 1))
		sS = TrimString (StringSegment (sClean, ":", 2))
		if !IsDigitsOnly (sM) || !IsDigitsOnly (sS) then
			return -1
		endIf
		return (StringToInt (sM) * 60) + StringToInt (sS)
	endIf
	return -1
EndFunction

String Function FormatSecondsToTimeStr (int iTotalSeconds)
	var
		int iSecTotal,
		int iHours,
		int iRem,
		int iMinutes,
		int iSeconds,
		string sMin,
		string sSec

	iSecTotal = iTotalSeconds
	if iSecTotal < 0 then
		iSecTotal = 0
	endIf
	iHours = iSecTotal / 3600
	iRem = iSecTotal % 3600
	iMinutes = iRem / 60
	iSeconds = iRem % 60

	if iSeconds < 10 then
		sSec = "0" + IntToString (iSeconds)
	else
		sSec = IntToString (iSeconds)
	endIf

	if iHours > 0 then
		if iMinutes < 10 then
			sMin = "0" + IntToString (iMinutes)
		else
			sMin = IntToString (iMinutes)
		endIf
		return IntToString (iHours) + ":" + sMin + ":" + sSec
	endIf
	return IntToString (iMinutes) + ":" + sSec
EndFunction

Void Function SayTimePart (string sKind)
	var
		handle hMain,
		object oMain,
		string sTitle,
		string sRaw,
		string sElapsedRaw,
		string sTotalRaw,
		int iElapsed,
		int iTotal,
		int iRemaining,
		string sSpoken

	hMain = GetVlcMainWindowHandle ()
	if !hMain then
		SayMessage (OT_ERROR, msgNotInMainWindow)
		return
	endIf
	oMain = GetUIAElementForHandle (hMain)

	sTitle = GetStatusBarTitle (oMain)
	if StringIsBlank (sTitle) then
		SayMessage (OT_STATUS, msgEmpty)
		BrailleMessage (msgEmpty)
		return
	endIf

	sRaw = GetStatusBarTimeRaw (oMain)
	if StringIsBlank (sRaw) || !StringContains (sRaw, "/") then
		SayMessage (OT_STATUS, msgTimeNotAvailable)
		BrailleMessage (msgTimeNotAvailable)
		return
	endIf

	sElapsedRaw = StringSegment (sRaw, "/", 1)
	sTotalRaw = StringSegment (sRaw, "/", 2)
	sSpoken = ""
	if sKind == "elapsed" then
		sSpoken = ComposeTime (sElapsedRaw)
	elif sKind == "total" then
		sSpoken = ComposeTime (sTotalRaw)
	elif sKind == "remaining" then
		iElapsed = ParseTimeToSeconds (sElapsedRaw)
		iTotal = ParseTimeToSeconds (sTotalRaw)
		if iElapsed >= 0 && iTotal >= 0 then
			iRemaining = iTotal - iElapsed
			if iRemaining < 0 then
				iRemaining = 0
			endIf
			sSpoken = ComposeTime (FormatSecondsToTimeStr (iRemaining))
		endIf
	endIf

	if !StringIsBlank (sSpoken) then
		SayMessage (OT_STATUS, sSpoken)
		BrailleMessage (sSpoken)
	else
		SayMessage (OT_STATUS, msgTimeNotAvailable)
		BrailleMessage (msgTimeNotAvailable)
	endIf
EndFunction

Object Function GetMuteButton (object oMain)
	var
		object oToolPane,
		object oImg

	if !oMain then
		return Null ()
	endIf

	oToolPane = GetControlsToolbar (oMain)
	if !oToolPane then
		return Null ()
	endIf

	; Fast targeted query: Mute/Unmute is the Image element in VLC's playback toolbar
	oImg = oToolPane.FindFirst (TreeScope_Descendants, FSUIACreateIntPropertyCondition (UIA_ControlTypePropertyId, UIA_ImageControlTypeId))
	if oImg then
		return oImg
	endIf

	return Null ()
EndFunction

Int Function IsMuteControlUnmuteDesc (object oMute)
	var
		string sInfo

	if !oMute then
		return FALSE
	endIf
	sInfo = StringLower (oMute.Name + " " + GetElementDescription (oMute))
	return (StringContains (sInfo, "unmute") > 0)
EndFunction

Void Function ReportMuteStateDelayed ()
	var
		handle hMain,
		object oMain,
		object oMute,
		int bNowUnmute

	g_iMuteTimer = 0
	hMain = GetVlcMainWindowHandle ()
	if hMain then
		oMain = GetUIAElementForHandle (hMain)
		oMute = GetMuteButton (oMain)
	endIf

	if oMute then
		bNowUnmute = IsMuteControlUnmuteDesc (oMute)
		if bNowUnmute then
			g_bIsMuted = TRUE
		elif g_bMuteDescWasUnmute && !bNowUnmute then
			g_bIsMuted = FALSE
		else
			g_bIsMuted = !g_bIsMuted
		endIf
	else
		g_bIsMuted = !g_bIsMuted
	endIf

	if g_bIsMuted then
		SayMessage (OT_STATUS, msgMuted)
		BrailleMessage (msgMuted)
	else
		SayMessage (OT_STATUS, msgUnmuted)
		BrailleMessage (msgUnmuted)
	endIf
EndFunction

Void Function SayVolumeNow ()
	var
		handle hMain,
		object oMain,
		object oVol,
		string sVal

	g_iVolumeTimer = 0
	g_bIsMuted = FALSE
	hMain = GetVlcMainWindowHandle ()
	if !hMain then
		return
	endIf
	oMain = GetUIAElementForHandle (hMain)
	oVol = GetVolumeDisplayElement (oMain)
	if !oVol then
		return
	endIf
	sVal = TrimString (GetElementValue (oVol))
	if !StringIsBlank (sVal) then
		if !StringContains (sVal, "%") then
			sVal = sVal + "%"
		endIf
		SayFormattedMessage (OT_STATUS, msgVolume, sVal)
		BrailleMessage (FormatString (msgVolume, sVal))
	endIf
EndFunction

String Function GetLoopModeLabel (int iLoopMode)
	if iLoopMode == VLC_LOOP_ALL then
		return msgLoopAll
	elif iLoopMode == VLC_LOOP_ONE then
		return msgLoopOne
	endIf
	return msgNoLoop
EndFunction

Void Function ResolveAndSpeakLoopTransition (int bBefore, int bAfter)
	var
		string sLabel

	; VLC 3.x cycles deterministically through:
	;   No loop (Off) -> Loop all (On) -> Loop one (On) -> No loop (Off)
	; Every (bBefore, bAfter) transition uniquely identifies the exact state!
	if !bAfter then
		g_iLoopMode = VLC_LOOP_NONE
	elif !bBefore && bAfter then
		g_iLoopMode = VLC_LOOP_ALL
	else
		g_iLoopMode = VLC_LOOP_ONE
	endIf

	sLabel = GetLoopModeLabel (g_iLoopMode)
	SayMessage (OT_STATUS, sLabel)
	BrailleMessage (sLabel)
EndFunction

Void Function ReportRepeatStateDelayed ()
	var
		handle hMain,
		object oMain,
		int bAfter

	g_iRepeatTimer = 0
	hMain = GetVlcMainWindowHandle ()
	if !hMain then
		return
	endIf
	oMain = GetUIAElementForHandle (hMain)
	bAfter = IsModeButtonChecked (oMain, VLC_CHECK_REPEAT)
	ResolveAndSpeakLoopTransition (g_bRepeatCheckedBefore, bAfter)
EndFunction

Void Function AdvanceAndSpeakLoop (int bBeforeChecked, int bHasBefore)
	var
		int iNow,
		int bRapid,
		string sLabel

	iNow = GetTickCount ()
	bRapid = (g_iLastLoopTick > 0 && (iNow - g_iLastLoopTick) >= 0 && (iNow - g_iLastLoopTick) < 300)
	g_iLastLoopTick = iNow

	if bRapid || !bHasBefore then
		if g_iLoopMode == VLC_LOOP_NONE then
			g_iLoopMode = VLC_LOOP_ALL
		elif g_iLoopMode == VLC_LOOP_ALL then
			g_iLoopMode = VLC_LOOP_ONE
		else
			g_iLoopMode = VLC_LOOP_NONE
		endIf
		sLabel = GetLoopModeLabel (g_iLoopMode)
		SayMessage (OT_STATUS, sLabel)
		BrailleMessage (sLabel)
		return
	endIf

	if !bBeforeChecked then
		g_iLoopMode = VLC_LOOP_ALL
		sLabel = GetLoopModeLabel (g_iLoopMode)
		SayMessage (OT_STATUS, sLabel)
		BrailleMessage (sLabel)
		return
	endIf

	if g_iLoopMode == VLC_LOOP_ALL then
		g_iLoopMode = VLC_LOOP_ONE
		sLabel = GetLoopModeLabel (g_iLoopMode)
		SayMessage (OT_STATUS, sLabel)
		BrailleMessage (sLabel)
	elif g_iLoopMode == VLC_LOOP_ONE then
		g_iLoopMode = VLC_LOOP_NONE
		sLabel = GetLoopModeLabel (g_iLoopMode)
		SayMessage (OT_STATUS, sLabel)
		BrailleMessage (sLabel)
	else
		; Loop was already enabled before JAWS tracked it: check once after VLC updates
		g_bRepeatCheckedBefore = TRUE
		if g_iRepeatTimer then
			UnscheduleFunction (g_iRepeatTimer)
		endIf
		g_iRepeatTimer = ScheduleFunction ("ReportRepeatStateDelayed", VLC_DELAY_STATE)
	endIf
EndFunction

Void Function AdvanceAndSpeakMute (int bWasUnmuteDesc, int bHasCtrl)
	var
		int iNow,
		int bRapid,
		int bNextMuted

	iNow = GetTickCount ()
	bRapid = (g_iLastMuteTick > 0 && (iNow - g_iLastMuteTick) >= 0 && (iNow - g_iLastMuteTick) < 300)
	g_iLastMuteTick = iNow

	if bHasCtrl && !bRapid then
		bNextMuted = !bWasUnmuteDesc
	else
		bNextMuted = !g_bIsMuted
	endIf
	g_bIsMuted = bNextMuted
	if g_bIsMuted then
		SayMessage (OT_STATUS, msgMuted)
		BrailleMessage (msgMuted)
	else
		SayMessage (OT_STATUS, msgUnmuted)
		BrailleMessage (msgUnmuted)
	endIf
EndFunction

Void Function CheckFullscreenAfterToggle ()
	var
		int bNowFs

	g_iFullscreenTimer = 0
	InvalidateControlsCache ()
	bNowFs = IsVlcFullscreen ()
	g_bIsFullscreen = bNowFs
	if !g_bFullscreenBefore && bNowFs then
		SayMessage (OT_STATUS, msgFullScreenShown)
		BrailleMessage (msgFullScreenShown)
	elif g_bFullscreenBefore && !bNowFs then
		SayMessage (OT_STATUS, msgFullScreenExited)
		BrailleMessage (msgFullScreenExited)
	elif !g_bFullscreenBefore && !bNowFs then
		SayMessage (OT_STATUS, msgFullScreenUnavailable)
		BrailleMessage (msgFullScreenUnavailable)
	endIf
EndFunction

Void Function CheckFullscreenAfterEscape ()
	var
		int bNowFs

	g_iFullscreenTimer = 0
	InvalidateControlsCache ()
	bNowFs = IsVlcFullscreen ()
	if !bNowFs then
		g_bIsFullscreen = FALSE
		SayMessage (OT_STATUS, msgFullScreenExited)
		BrailleMessage (msgFullScreenExited)
	endIf
EndFunction

Void Function ReportShuffleStateDelayed ()
	var
		handle hMain,
		object oMain

	g_iShuffleTimer = 0
	hMain = GetVlcMainWindowHandle ()
	if !hMain then
		return
	endIf
	oMain = GetUIAElementForHandle (hMain)
	if IsModeButtonChecked (oMain, VLC_CHECK_SHUFFLE) then
		SayMessage (OT_STATUS, msgChecked)
		BrailleMessage (msgShuffleMode + " " + msgChecked)
	else
		SayMessage (OT_STATUS, msgUnchecked)
		BrailleMessage (msgShuffleMode + " " + msgUnchecked)
	endIf
EndFunction

Void Function CheckSpeedChangeDelayed ()
	var
		handle hMain,
		object oMain,
		string sSpeed,
		string sClean

	g_iSpeedTimer = 0
	hMain = GetVlcMainWindowHandle ()
	if !hMain then
		return
	endIf
	oMain = GetUIAElementForHandle (hMain)
	sSpeed = GetStatusBarSpeed (oMain)
	if !StringIsBlank (sSpeed) then
		sClean = StringLower (sSpeed)
		if sClean != g_sLastSpeed then
			g_sLastSpeed = sClean
			SpeakSpeedValue (sSpeed)
		endIf
	endIf
EndFunction

; =============================================================================
; SECTION 7: Layered Dialogs & Anchored Playlist Support
; =============================================================================

Object Function GetVisibleSiblingDialog (object oMain)
	var
		object oRoot,
		object oCond,
		object oWindows,
		object oWin,
		int iMainPid,
		int i,
		string sClass

	if !oMain then
		return Null ()
	endIf

	; Search ONLY top-level windows belonging to the SAME VLC process ID!
	; (Never walk arbitrary Desktop siblings, which belong to other apps like File Explorer.)
	iMainPid = oMain.ProcessId
	if !iMainPid then
		return Null ()
	endIf

	oRoot = FSUIAGetRootElement ()
	if !oRoot then
		return Null ()
	endIf

	oCond = FSUIACreateIntPropertyCondition (UIA_ProcessIdPropertyId, iMainPid)
	oWindows = oRoot.FindAll (TreeScope_Children, oCond)
	if !oWindows then
		return Null ()
	endIf

	i = 0
	while i < oWindows.Count
		oWin = oWindows (i)
		if !FSUIACompareElements (oWin, oMain) && IsElementVisibleAndEnabled (oWin) then
			sClass = oWin.ClassName
			if (sClass == VLC_CLASS_MAIN || sClass == VLC_CLASS_TOOL)
			&& !IsMainWindowElement (oWin)
			&& !StringIsBlank (oWin.Name) then
				return oWin
			endIf
		endIf
		i = i + 1
	endWhile

	return Null ()
EndFunction

Int Function FocusVisibleDialog (object oMain)
	var
		object oDlg

	oDlg = GetVisibleSiblingDialog (oMain)
	if !oDlg then
		return FALSE
	endIf
	oDlg.SetFocus ()
	if !FSUIACompareElements (GetFocusedUIAElement (), oDlg) then
		ClickUIAElement (oDlg, FALSE)
	endIf
	return TRUE
EndFunction

Object Function GetAnchoredPlaylistTarget (object oMain)
	var
		object oPanel,
		object oTrees,
		object oTree,
		object oHeaderCond,
		object oEdit,
		object oSplit,
		int i

	if !oMain then
		return Null ()
	endIf

	oPanel = GetPlaylistPanel (oMain)
	if !oPanel then
		return Null ()
	endIf

	; Prefer the playlist tracks Tree (the Tree with Title/Duration/Artist column headers)
	oTrees = oPanel.FindAll (TreeScope_Descendants, FSUIACreateIntPropertyCondition (UIA_ControlTypePropertyId, UIA_TreeControlTypeId))
	if oTrees && oTrees.Count > 0 then
		oHeaderCond = FSUIACreateIntPropertyCondition (UIA_ControlTypePropertyId, UIA_HeaderControlTypeId)
		i = 0
		while i < oTrees.Count
			oTree = oTrees (i)
			if IsElementVisibleAndEnabled (oTree) && oTree.FindFirst (TreeScope_Children, oHeaderCond) then
				return oTree
			endIf
			i = i + 1
		endWhile
		if IsElementVisibleAndEnabled (oTrees (0)) then
			return oTrees (0)
		endIf
	endIf

	; Next prefer the Playlist Search box
	oEdit = oPanel.FindFirst (TreeScope_Descendants, FSUIACreateIntPropertyCondition (UIA_ControlTypePropertyId, UIA_EditControlTypeId))
	if oEdit && IsElementVisibleAndEnabled (oEdit) then
		return oEdit
	endIf

	; Fallback to SplitButton inside Playlist panel
	oSplit = oPanel.FindFirst (TreeScope_Descendants, FSUIACreateIntPropertyCondition (UIA_ControlTypePropertyId, UIA_SplitButtonControlTypeId))
	if oSplit && IsElementVisibleAndEnabled (oSplit) then
		return oSplit
	endIf

	return Null ()
EndFunction

Void Function ReportPlaylistToggleDelayed ()
	var
		handle hMain,
		object oMain,
		object oPanel,
		object oFocus,
		object oTarget

	g_iPlaylistTimer = 0
	hMain = GetVlcMainWindowHandle ()
	if !hMain then
		return
	endIf
	oMain = GetUIAElementForHandle (hMain)
	oPanel = GetPlaylistPanel (oMain)

	if oPanel then
		g_bAnchoredPlaylist = TRUE
		SayMessage (OT_STATUS, msgPlaylist)
		BrailleMessage (msgPlaylist)
		; If focus stayed stuck on the main window, move it into the Playlist tracks/controls
		oFocus = GetFocusedUIAElement ()
		if !oFocus || IsMainWindowElement (oFocus) then
			oTarget = GetAnchoredPlaylistTarget (oMain)
			if oTarget then
				oTarget.SetFocus ()
				if !IsInsidePlaylistPanel (GetFocusedUIAElement ()) then
					ClickUIAElement (oTarget, FALSE)
				endIf
			endIf
		endIf
	else
		g_bAnchoredPlaylist = FALSE
		ResetPlaylistSelection ()
		SayMessage (OT_STATUS, msgPlaylistClosed)
		BrailleMessage (msgPlaylistClosed)
	endIf
EndFunction

; =============================================================================
; SECTION 8: Media Info Dialog & Playlist Item Helpers
; =============================================================================

Int Function IsInMediaInfoEdit ()
	var
		handle hFocus,
		int iStyle,
		object oFocus

	if UserBufferIsActive () then
		return FALSE
	endIf
	hFocus = GetFocus ()
	if GetWindowClass (hFocus) != VLC_CLASS_MAIN then
		return FALSE
	endIf
	iStyle = GetWindowStyleBits (hFocus)
	if iStyle == VLC_STYLE_MEDIAINFO_EDIT then
		oFocus = GetFocusedUIAElement ()
		if oFocus && oFocus.ControlType == UIA_EditControlTypeId then
			return TRUE
		endIf
	endIf
	return FALSE
EndFunction

Int Function IsInPlaylistItem ()
	var
		handle hFocus,
		object oFocus,
		int iType,
		int iRole

	if UserBufferIsActive () then
		return FALSE
	endIf
	hFocus = GetFocus ()
	oFocus = GetFocusedUIAElement ()
	if !oFocus then
		return FALSE
	endIf
	iType = oFocus.ControlType
	iRole = GetLegacyRole (oFocus)
	if (iType == UIA_ListItemControlTypeId || iRole == VLC_MSAA_ROLE_LISTITEM)
	&& (GetWindowName (hFocus) == VLC_WND_STANDARD_PL || IsInsidePlaylistPanel (oFocus)) then
		return TRUE
	endIf
	return FALSE
EndFunction

Void Function SelectPlaylistSibling (int bNext)
	var
		object oFocus,
		object oTarget,
		object oScroll

	oFocus = GetFocusedUIAElement ()
	if !oFocus then
		if bNext then
			PerformScript SayNextLine ()
		else
			PerformScript SayPriorLine ()
		endIf
		return
	endIf

	if bNext then
		oTarget = GetNextSiblingElement (oFocus)
	else
		oTarget = GetPreviousSiblingElement (oFocus)
	endIf

	if oTarget && (oTarget.ControlType == UIA_ListItemControlTypeId || GetLegacyRole (oTarget) == VLC_MSAA_ROLE_LISTITEM) then
		oScroll = oTarget.GetScrollItemPattern ()
		if oScroll then
			oScroll.ScrollIntoView ()
		endIf
		if ClickUIAElement (oTarget, FALSE) then
			oTarget.SetFocus ()
			if !StringIsBlank (oTarget.Name) then
				SayMessage (OT_LINE, oTarget.Name)
				BrailleMessage (oTarget.Name)
			endIf
		else
			Beep ()
		endIf
	else
		Beep ()
	endIf
EndFunction

; =============================================================================
; SECTION 8B: Accessible Playlist Multi-Selection, Title+Duration & Drag-Drop
; =============================================================================

Int Function IsTrackItemType (int iType)
	return (iType == UIA_TreeItemControlTypeId || iType == UIA_ListItemControlTypeId || iType == UIA_DataItemControlTypeId)
EndFunction

Int Function IsTrackContainerType (int iType)
	return (iType == UIA_TreeControlTypeId || iType == UIA_ListControlTypeId || iType == UIA_TableControlTypeId || iType == UIA_DataGridControlTypeId)
EndFunction

Int Function IsDurationText (string sText)
	var
		string sClean,
		int iLen,
		int i,
		int iColons,
		string sCh

	sClean = TrimString (sText)
	iLen = StringLength (sClean)
	if iLen < 4 || iLen > 10 then
		return FALSE
	endIf
	iColons = 0
	i = 1
	while i <= iLen
		sCh = SubString (sClean, i, 1)
		if sCh == ":" then
			iColons = iColons + 1
		elif !StringContains ("0123456789", sCh) then
			return FALSE
		endIf
		i = i + 1
	endWhile
	return (iColons == 1 || iColons == 2)
EndFunction

Int Function IsSourcesSidebarTree (object oTree)
	var
		object oChildren,
		int i,
		int iChecked,
		string sName

	if !oTree then
		return FALSE
	endIf
	oChildren = oTree.FindAll (TreeScope_Children, FSUIACreateTrueCondition ())
	if !oChildren then
		return FALSE
	endIf
	i = 0
	iChecked = 0
	while i < oChildren.Count && iChecked < 12
		if IsTrackItemType (oChildren (i).ControlType) then
			sName = StringLower (TrimString (oChildren (i).Name))
			if sName == "media library" || sName == "my computer" || sName == "local network"
			|| sName == "internet" || sName == "discs" then
				return TRUE
			endIf
			iChecked = iChecked + 1
		endIf
		i = i + 1
	endWhile
	return FALSE
EndFunction

Int Function IsPlaylistTrackContainer (object oElem)
	if !oElem then
		return FALSE
	endIf
	if oElem.Name == VLC_WND_STANDARD_PL then
		return TRUE
	endIf
	if !IsTrackContainerType (oElem.ControlType) then
		return FALSE
	endIf
	if IsSourcesSidebarTree (oElem) then
		return FALSE
	endIf
	return TRUE
EndFunction

Object Function GetTrackContainerForElement (object oElem)
	var
		object oCur,
		int iDepth

	oCur = oElem
	iDepth = 0
	while oCur && iDepth < 6
		if IsTrackContainerType (oCur.ControlType) || oCur.Name == VLC_WND_STANDARD_PL then
			if IsPlaylistTrackContainer (oCur) then
				return oCur
			endIf
			return Null ()
		endIf
		oCur = GetParentElement (oCur)
		iDepth = iDepth + 1
	endWhile
	return Null ()
EndFunction

Int Function IsInSourcesSidebar (object oElem)
	var
		object oCur,
		int iDepth

	oCur = oElem
	iDepth = 0
	while oCur && iDepth < 6
		if IsTrackContainerType (oCur.ControlType) then
			return IsSourcesSidebarTree (oCur)
		endIf
		oCur = GetParentElement (oCur)
		iDepth = iDepth + 1
	endWhile
	return FALSE
EndFunction

Object Function ResolveFocusedPlaylistItem (object oTree, object oFocus)
	; In Qt5 QTreeView, FSUIAGetFocusedElement() can return the Tree container itself
	; while the active track row cell carries HasKeyboardFocus / MSAA FOCUSED / SELECTED.
	var
		object oDeep,
		object oFound,
		object oChildren,
		object oChild,
		object oSel,
		object oFallbackSel,
		int i,
		int iState

	if oFocus && IsTrackItemType (oFocus.ControlType) then
		return oFocus
	endIf

	; 1) Try JAWS deepest focus element first
	oDeep = CreateUIAFocusElement (TRUE)
	if oDeep && IsTrackItemType (oDeep.ControlType) then
		return oDeep
	endIf

	if !oTree then
		return Null ()
	endIf

	; 2) Fast UIA query for focused TreeItem child
	oFound = oTree.FindFirst (TreeScope_Children, FSUIACreateAndCondition (FSUIACreateBoolCondition (UIA_HasKeyboardFocusPropertyId, TRUE), FSUIACreateIntPropertyCondition (UIA_ControlTypePropertyId, UIA_TreeItemControlTypeId)))
	if oFound then
		return oFound
	endIf

	; 3) Check descendants in case track items are nested or ListItem/DataItem
	oFound = oTree.FindFirst (TreeScope_Descendants, FSUIACreateBoolCondition (UIA_HasKeyboardFocusPropertyId, TRUE))
	if oFound && IsTrackItemType (oFound.ControlType) then
		return oFound
	endIf

	; 4) Scan direct track children for MSAA FOCUSED (preferred) or SELECTED (fallback)
	oChildren = oTree.FindAll (TreeScope_Children, FSUIACreateTrueCondition ())
	if !oChildren then
		return Null ()
	endIf
	oFallbackSel = Null ()
	i = 0
	while i < oChildren.Count
		oChild = oChildren (i)
		if IsTrackItemType (oChild.ControlType) then
			iState = GetLegacyState (oChild)
			if (iState & VLC_MSAA_STATE_FOCUSED) then
				return oChild
			endIf
			if !oFallbackSel then
				if (iState & VLC_MSAA_STATE_SELECTED) then
					oFallbackSel = oChild
				else
					oSel = oChild.GetSelectionItemPattern ()
					if oSel && oSel.IsSelected then
						oFallbackSel = oChild
					endIf
				endIf
			endIf
		endIf
		i = i + 1
	endWhile

	return oFallbackSel
EndFunction

Void Function FocusPlaylistRow (object oTarget)
	var
		object oScroll,
		object oSel

	if !oTarget then
		return
	endIf
	oScroll = oTarget.GetScrollItemPattern ()
	if oScroll then
		oScroll.ScrollIntoView ()
	endIf
	oSel = oTarget.GetSelectionItemPattern ()
	if oSel then
		oSel.Select ()
	endIf
	oTarget.SetFocus ()
	if !oTarget.HasKeyboardFocus && !(GetLegacyState (oTarget) & VLC_MSAA_STATE_FOCUSED) then
		ClickUIAElement (oTarget, FALSE)
		oTarget.SetFocus ()
	endIf
EndFunction

String Function GetCellText (object oCell)
	var
		string sTxt

	if !oCell then
		return ""
	endIf
	sTxt = TrimString (StripHtmlTags (oCell.Name))
	if !StringIsBlank (sTxt) then
		return sTxt
	endIf
	return TrimString (GetElementValue (oCell))
EndFunction

Int Function GetPlaylistRowCellCount (object oCell)
	var
		object oRect,
		object oCur,
		object oSib,
		object oSibRect,
		int iBaseMidY,
		int iSibMidY,
		int iDiff,
		int iCount,
		int iSteps

	if !oCell then
		return 0
	endIf
	oRect = oCell.BoundingRectangle
	if !oRect || (oRect.bottom - oRect.top) <= 0 then
		return 1
	endIf
	iBaseMidY = (oRect.top + oRect.bottom) / 2
	iCount = 1

	oCur = oCell
	iSteps = 0
	while iSteps < 8
		oSib = GetPreviousSiblingElement (oCur)
		if !oSib || !IsTrackItemType (oSib.ControlType) then
			iSteps = 99
		else
			oSibRect = oSib.BoundingRectangle
			if oSibRect && (oSibRect.bottom - oSibRect.top) > 0 then
				iSibMidY = (oSibRect.top + oSibRect.bottom) / 2
				iDiff = iSibMidY - iBaseMidY
				if iDiff < 0 then iDiff = 0 - iDiff endIf
				if iDiff <= 3 then
					iCount = iCount + 1
					oCur = oSib
				else
					iSteps = 99
				endIf
			else
				iSteps = 99
			endIf
		endIf
		iSteps = iSteps + 1
	endWhile

	oCur = oCell
	iSteps = 0
	while iSteps < 8
		oSib = GetNextSiblingElement (oCur)
		if !oSib || !IsTrackItemType (oSib.ControlType) then
			iSteps = 99
		else
			oSibRect = oSib.BoundingRectangle
			if oSibRect && (oSibRect.bottom - oSibRect.top) > 0 then
				iSibMidY = (oSibRect.top + oSibRect.bottom) / 2
				iDiff = iSibMidY - iBaseMidY
				if iDiff < 0 then iDiff = 0 - iDiff endIf
				if iDiff <= 3 then
					iCount = iCount + 1
					oCur = oSib
				else
					iSteps = 99
				endIf
			else
				iSteps = 99
			endIf
		endIf
		iSteps = iSteps + 1
	endWhile

	return iCount
EndFunction

String Function GetPlaylistRowSignature (object oCell)
	; Returns "Title\tDuration" for any cell on a VLC playlist row (walks same-Y siblings left to right).
	var
		object oRect,
		object oLeft,
		object oSib,
		object oSibRect,
		int iBaseMidY,
		int iSibMidY,
		int iDiff,
		int iSteps,
		string sTxt,
		string sTitle,
		string sDur

	if !oCell then
		return "\t"
	endIf
	oRect = oCell.BoundingRectangle
	if !oRect || (oRect.bottom - oRect.top) <= 0 then
		return GetCellText (oCell) + "\t"
	endIf
	iBaseMidY = (oRect.top + oRect.bottom) / 2

	; Walk left to find column 0 on this visual row
	oLeft = oCell
	iSteps = 0
	while iSteps < 8
		oSib = GetPreviousSiblingElement (oLeft)
		if !oSib || !IsTrackItemType (oSib.ControlType) then
			iSteps = 99
		else
			oSibRect = oSib.BoundingRectangle
			if oSibRect && (oSibRect.bottom - oSibRect.top) > 0 then
				iSibMidY = (oSibRect.top + oSibRect.bottom) / 2
				iDiff = iSibMidY - iBaseMidY
				if iDiff < 0 then iDiff = 0 - iDiff endIf
				if iDiff <= 3 then
					oLeft = oSib
				else
					iSteps = 99
				endIf
			else
				iSteps = 99
			endIf
		endIf
		iSteps = iSteps + 1
	endWhile

	; Walk right across all cells on this visual row to collect Title and Duration
	sTitle = ""
	sDur = ""
	oSib = oLeft
	iSteps = 0
	while oSib && iSteps < 10
		if !IsTrackItemType (oSib.ControlType) then
			iSteps = 99
		else
			oSibRect = oSib.BoundingRectangle
			if oSibRect && (oSibRect.bottom - oSibRect.top) > 0 then
				iSibMidY = (oSibRect.top + oSibRect.bottom) / 2
				iDiff = iSibMidY - iBaseMidY
				if iDiff < 0 then iDiff = 0 - iDiff endIf
				if iDiff <= 3 then
					sTxt = GetCellText (oSib)
					if !StringIsBlank (sTxt) then
						if IsDurationText (sTxt) && StringIsBlank (sDur) then
							sDur = sTxt
						elif StringIsBlank (sTitle) then
							sTitle = sTxt
						endIf
					endIf
					oSib = GetNextSiblingElement (oSib)
				else
					iSteps = 99
				endIf
			else
				iSteps = 99
			endIf
		endIf
		iSteps = iSteps + 1
	endWhile

	if StringIsBlank (sTitle) then
		sTitle = GetCellText (oLeft)
	endIf
	return sTitle + "\t" + sDur
EndFunction

String Function GetSignatureTitle (string sSig)
	return TrimString (StringSegment (sSig, "\t", 1))
EndFunction

String Function GetSignatureDuration (string sSig)
	return TrimString (StringSegment (sSig, "\t", 2))
EndFunction

Collection Function SortVisiblePlaylistRows (collection colRows)
	; Sorts visible rows in-place by visual BoundingRectangle.Top (fixes stale Qt5 UIA child order after drops).
	var
		int iCount,
		collection colVisPos,
		collection colVisObj,
		collection colVisTop,
		int iVisCount,
		int i,
		int j,
		int iCmpTop,
		int bShift,
		object oRow,
		object oTmpObj,
		object oRect,
		int iKeyTop,
		object oKeyObj,
		int iPos

	iCount = CollectionItemCount (colRows)
	if iCount <= 1 then
		return colRows
	endIf

	colVisPos = new collection
	colVisObj = new collection
	colVisTop = new collection
	iVisCount = 0

	i = 0
	while i < iCount
		oRow = colRows [IntToString (i)]
		oRect = oRow.BoundingRectangle
		if oRect && (oRect.Right - oRect.Left) > 0 && (oRect.Bottom - oRect.Top) > 0 then
			colVisPos [IntToString (iVisCount)] = i
			colVisObj [IntToString (iVisCount)] = oRow
			colVisTop [IntToString (iVisCount)] = oRect.Top
			iVisCount = iVisCount + 1
		endIf
		i = i + 1
	endWhile

	if iVisCount <= 1 then
		return colRows
	endIf

	; Insertion sort visible entries by Top coordinate
	i = 1
	while i < iVisCount
		iKeyTop = colVisTop [IntToString (i)]
		oKeyObj = colVisObj [IntToString (i)]
		j = i - 1
		bShift = TRUE
		while j >= 0 && bShift
			iCmpTop = colVisTop [IntToString (j)]
			if iCmpTop > iKeyTop then
				oTmpObj = colVisObj [IntToString (j)]
				colVisTop [IntToString (j + 1)] = iCmpTop
				colVisObj [IntToString (j + 1)] = oTmpObj
				j = j - 1
			else
				bShift = FALSE
			endIf
		endWhile
		colVisTop [IntToString (j + 1)] = iKeyTop
		colVisObj [IntToString (j + 1)] = oKeyObj
		i = i + 1
	endWhile

	i = 0
	while i < iVisCount
		iPos = colVisPos [IntToString (i)]
		oTmpObj = colVisObj [IntToString (i)]
		colRows [IntToString (iPos)] = oTmpObj
		i = i + 1
	endWhile

	return colRows
EndFunction

Collection Function GetPlaylistRows (object oTree, object oFocusItem)
	var
		collection colItems,
		collection colRows,
		object oRowParent,
		object oChildren,
		object oItem,
		object oBaseRect,
		object oCurRect,
		int i,
		int j,
		int iItemCount,
		int iFirstVis,
		int iColCount,
		int iPrevLeft,
		int iDiff,
		int iOutIdx

	colRows = new collection
	if !oTree then
		return colRows
	endIf

	oRowParent = oTree
	if oFocusItem && !FSUIACompareElements (oFocusItem, oTree) && IsTrackItemType (oFocusItem.ControlType) then
		oItem = GetParentElement (oFocusItem)
		if oItem then
			oRowParent = oItem
		endIf
	endIf

	oChildren = oRowParent.FindAll (TreeScope_Children, FSUIACreateTrueCondition ())
	if !oChildren then
		return colRows
	endIf

	colItems = new collection
	iItemCount = 0
	i = 0
	while i < oChildren.Count
		oItem = oChildren (i)
		if IsTrackItemType (oItem.ControlType) then
			colItems [IntToString (iItemCount)] = oItem
			iItemCount = iItemCount + 1
		endIf
		i = i + 1
	endWhile

	if iItemCount == 0 then
		return colRows
	endIf

	; Detect multi-column stride (e.g. Title, Duration, Album exposed as sibling TreeItems on same Y)
	iColCount = 1
	iFirstVis = -1
	i = 0
	while i < iItemCount && iFirstVis < 0
		oItem = colItems [IntToString (i)]
		oBaseRect = oItem.BoundingRectangle
		if oBaseRect && (oBaseRect.Right - oBaseRect.Left) > 0 && (oBaseRect.Bottom - oBaseRect.Top) > 0 then
			iFirstVis = i
		endIf
		i = i + 1
	endWhile

	if iFirstVis >= 0 then
		oItem = colItems [IntToString (iFirstVis)]
		oBaseRect = oItem.BoundingRectangle
		iPrevLeft = oBaseRect.Left
		j = iFirstVis + 1
		while j < iItemCount
			oItem = colItems [IntToString (j)]
			oCurRect = oItem.BoundingRectangle
			if oCurRect && (oCurRect.Right - oCurRect.Left) > 0 && (oCurRect.Bottom - oCurRect.Top) > 0 then
				iDiff = oCurRect.Top - oBaseRect.Top
				if iDiff < 0 then iDiff = 0 - iDiff endIf
				if iDiff <= 2 && oCurRect.Left > iPrevLeft then
					iColCount = iColCount + 1
					iPrevLeft = oCurRect.Left
					j = j + 1
				else
					j = iItemCount
				endIf
			else
				j = iItemCount
			endIf
		endWhile
	endIf

	iOutIdx = 0
	i = 0
	while i < iItemCount
		oItem = colItems [IntToString (i)]
		colRows [IntToString (iOutIdx)] = oItem
		iOutIdx = iOutIdx + 1
		i = i + iColCount
	endWhile

	return SortVisiblePlaylistRows (colRows)
EndFunction

Int Function GetPlaylistRowIndex (collection colRows, object oFocus)
	var
		int iCount,
		int i,
		object oFocusRect,
		object oRow,
		object oRowRect,
		int iFocusMidY,
		int iRowMidY,
		int iDiff,
		int iBestIdx,
		int iBestDist,
		int iMaxTol,
		string sFocusSig

	if !oFocus then
		return -1
	endIf
	; Never match a container element's full bounding rectangle against row midpoints!
	if !IsTrackItemType (oFocus.ControlType) then
		return -1
	endIf
	iCount = CollectionItemCount (colRows)
	if iCount == 0 then
		return -1
	endIf

	; Pass 1: Match by vertical screen coordinate (most reliable in Qt5 multi-column QTreeView)
	oFocusRect = oFocus.BoundingRectangle
	if oFocusRect && (oFocusRect.Bottom - oFocusRect.Top) > 0 then
		iFocusMidY = (oFocusRect.Top + oFocusRect.Bottom) / 2
		iMaxTol = (oFocusRect.Bottom - oFocusRect.Top) / 2
		if iMaxTol < 4 then iMaxTol = 4 endIf
		iBestIdx = -1
		iBestDist = 999999
		i = 0
		while i < iCount
			oRow = colRows [IntToString (i)]
			oRowRect = oRow.BoundingRectangle
			if oRowRect && (oRowRect.Bottom - oRowRect.Top) > 0 then
				iRowMidY = (oRowRect.Top + oRowRect.Bottom) / 2
				iDiff = iRowMidY - iFocusMidY
				if iDiff < 0 then iDiff = 0 - iDiff endIf
				if iDiff <= iMaxTol && iDiff < iBestDist then
					iBestDist = iDiff
					iBestIdx = i
				endIf
			endIf
			i = i + 1
		endWhile
		if iBestIdx >= 0 then
			return iBestIdx
		endIf
	endIf

	; Pass 2: Direct UIA element comparison
	i = 0
	while i < iCount
		oRow = colRows [IntToString (i)]
		if FSUIACompareElements (oRow, oFocus) then
			return i
		endIf
		i = i + 1
	endWhile

	; Pass 3: Match by (Title, Duration) signature
	sFocusSig = GetPlaylistRowSignature (oFocus)
	if !StringIsBlank (GetSignatureTitle (sFocusSig)) then
		i = 0
		while i < iCount
			oRow = colRows [IntToString (i)]
			if GetPlaylistRowSignature (oRow) == sFocusSig then
				return i
			endIf
			i = i + 1
		endWhile
	endIf

	return -1
EndFunction

Int Function IsRowInIndexList (string sList, int iIdx)
	if iIdx < 0 || StringIsBlank (sList) then
		return FALSE
	endIf
	return (StringContains (sList, "|" + IntToString (iIdx) + "|") > 0)
EndFunction

Int Function SpeakPlaylistTrackRow (object oTree, object oItem)
	; Announces "<Title>, <Duration>" (plus "cut"/"selected" tag if marked) for a multi-column playlist track.
	; Returns TRUE if handled, FALSE for single-column trees (e.g. Preferences dialog) so JAWS handles them normally.
	var
		string sSig,
		string sTitle,
		string sDur,
		string sOut,
		int iRowIdx

	if !oTree || !oItem then
		return FALSE
	endIf
	sSig = GetPlaylistRowSignature (oItem)
	sTitle = GetSignatureTitle (sSig)
	sDur = GetSignatureDuration (sSig)
	if StringIsBlank (sDur) && GetPlaylistRowCellCount (oItem) <= 1 then
		return FALSE
	endIf
	if StringIsBlank (sTitle) then
		return FALSE
	endIf

	sOut = sTitle
	if !StringIsBlank (sDur) && sDur != sTitle then
		sOut = sOut + ", " + sDur
	endIf
	if !StringIsBlank (g_sPlSelectedRows) || !StringIsBlank (g_sPlCutRows) then
		iRowIdx = GetPlaylistRowIndex (GetPlaylistRows (oTree, oItem), oItem)
		if IsRowInIndexList (g_sPlCutRows, iRowIdx) then
			sOut = sOut + ", " + msgCutTag
		elif IsRowInIndexList (g_sPlSelectedRows, iRowIdx) then
			sOut = sOut + ", " + msgSelected
		endIf
	endIf

	SayMessage (OT_CONTROL_NAME, sOut)
	BrailleMessage (sOut)
	return TRUE
EndFunction

String Function AddRowToIndexList (string sList, int iIdx)
	if iIdx < 0 then
		return sList
	endIf
	if IsRowInIndexList (sList, iIdx) then
		return sList
	endIf
	if StringIsBlank (sList) then
		return "|" + IntToString (iIdx) + "|"
	endIf
	return sList + IntToString (iIdx) + "|"
EndFunction

String Function RemoveRowFromIndexList (string sList, int iIdx)
	var
		string sOut

	if !IsRowInIndexList (sList, iIdx) then
		return sList
	endIf
	sOut = StringReplaceSubstrings (sList, "|" + IntToString (iIdx) + "|", "|")
	if sOut == "|" then
		return ""
	endIf
	return sOut
EndFunction

Int Function CountIndexList (string sList)
	var
		int iLen,
		int i,
		int iPipes

	if StringIsBlank (sList) then
		return 0
	endIf
	iLen = StringLength (sList)
	iPipes = 0
	i = 1
	while i <= iLen
		if SubString (sList, i, 1) == "|" then
			iPipes = iPipes + 1
		endIf
		i = i + 1
	endWhile
	if iPipes < 2 then
		return 0
	endIf
	return iPipes - 1
EndFunction

Int Function FindRowBySignature (collection colRows, string sSig, int iPreferIdx)
	var
		int iCount,
		int i,
		string sWantTitle,
		string sRowSig,
		int iBestExact,
		int iBestExactDist,
		int iBestTitle,
		int iBestTitleDist,
		int iDist

	iCount = CollectionItemCount (colRows)
	sWantTitle = GetSignatureTitle (sSig)
	iBestExact = -1
	iBestExactDist = 999999
	iBestTitle = -1
	iBestTitleDist = 999999

	i = 0
	while i < iCount
		sRowSig = GetPlaylistRowSignature (colRows [IntToString (i)])
		iDist = i - iPreferIdx
		if iDist < 0 then iDist = 0 - iDist endIf
		if iPreferIdx < 0 then iDist = i endIf

		if sRowSig == sSig then
			if iDist < iBestExactDist then
				iBestExactDist = iDist
				iBestExact = i
			endIf
		elif !StringIsBlank (sWantTitle) && GetSignatureTitle (sRowSig) == sWantTitle then
			if iDist < iBestTitleDist then
				iBestTitleDist = iDist
				iBestTitle = i
			endIf
		endIf
		i = i + 1
	endWhile

	if iBestExact >= 0 then
		return iBestExact
	endIf
	return iBestTitle
EndFunction

Int Function IsRowVisibleInTree (object oRow, object oTreeRect, int iHeaderH)
	var
		object oRect,
		int iMidY,
		int iVpTop,
		int iVpBot

	if !oRow || !oTreeRect then
		return FALSE
	endIf
	if !IsElementVisibleAndEnabled (oRow) then
		return FALSE
	endIf
	oRect = oRow.BoundingRectangle
	if !oRect || (oRect.right - oRect.left) <= 0 || (oRect.bottom - oRect.top) <= 0 then
		return FALSE
	endIf
	iVpTop = oTreeRect.top + iHeaderH + 1
	iVpBot = oTreeRect.bottom - 2
	if iVpBot <= iVpTop then
		iVpTop = oTreeRect.top + 2
	endIf
	iMidY = (oRect.top + oRect.bottom) / 2
	return (iMidY >= iVpTop && iMidY <= iVpBot)
EndFunction

Int Function GetTreeHeaderHeight (object oTree)
	var
		object oHdr,
		object oRect

	if !oTree then
		return 0
	endIf
	oHdr = oTree.FindFirst (TreeScope_Children, FSUIACreateIntPropertyCondition (UIA_ControlTypePropertyId, UIA_HeaderControlTypeId))
	if oHdr then
		oRect = oHdr.BoundingRectangle
		if oRect && (oRect.bottom - oRect.top) > 0 then
			return oRect.bottom - oRect.top
		endIf
	endIf
	return 24
EndFunction

Int Function DragVisiblePlaylistRow (object oSrc, object oDst, int bPlaceAfter, object oTreeRect, int bIsLastRow)
	var
		object oSrcRect,
		object oDstRect,
		int iSrcW,
		int iDstW,
		int iOffsetX,
		int iSrcX,
		int iSrcY,
		int iDstX,
		int iDstY,
		int iBreakY,
		int iSteps,
		int iStep,
		int iCurX,
		int iCurY,
		int iLock

	if !oSrc || !oDst then
		return FALSE
	endIf
	oSrcRect = oSrc.BoundingRectangle
	oDstRect = oDst.BoundingRectangle
	if !oSrcRect || !oDstRect then
		return FALSE
	endIf
	if (oSrcRect.Bottom - oSrcRect.Top) <= 0 || (oDstRect.Bottom - oDstRect.Top) <= 0 then
		return FALSE
	endIf

	iSrcW = oSrcRect.Right - oSrcRect.Left
	iDstW = oDstRect.Right - oDstRect.Left
	iOffsetX = iSrcW / 3
	if iOffsetX > 60 then iOffsetX = 60 endIf
	if iOffsetX < 20 then iOffsetX = 20 endIf

	; Alternate X by 16px across consecutive drags so Windows never sees a double-click (auto-play)
	if g_iPlDragToggleOffset == 0 then
		g_iPlDragToggleOffset = 16
	else
		g_iPlDragToggleOffset = 0
	endIf

	iSrcX = oSrcRect.Left + iOffsetX + g_iPlDragToggleOffset
	if iSrcX >= oSrcRect.Right - 4 then
		iSrcX = (oSrcRect.Left + oSrcRect.Right) / 2
	endIf
	iSrcY = (oSrcRect.Top + oSrcRect.Bottom) / 2

	iOffsetX = iDstW / 3
	if iOffsetX > 60 then iOffsetX = 60 endIf
	if iOffsetX < 20 then iOffsetX = 20 endIf
	iDstX = oDstRect.Left + iOffsetX
	if iDstX >= oDstRect.Right - 4 then
		iDstX = (oDstRect.Left + oDstRect.Right) / 2
	endIf

	if bPlaceAfter then
		if bIsLastRow && oTreeRect && (oDstRect.Bottom + 6) < oTreeRect.Bottom then
			iDstY = oDstRect.Bottom + 4
		else
			iDstY = oDstRect.Bottom - 1
		endIf
	else
		iDstY = oDstRect.Top + 1
	endIf

	; Break Qt5 QApplication::startDragDistance() (~10px) toward destination so Qt5 enters OLE DoDragDrop
	if iDstY >= iSrcY then
		iBreakY = iSrcY + 12
		if iBreakY > iDstY then iBreakY = iDstY endIf
	else
		iBreakY = iSrcY - 12
		if iBreakY < iDstY then iBreakY = iDstY endIf
	endIf

	SaveCursor ()
	JAWSCursor ()
	MoveTo (iSrcX, iSrcY)
	Delay (1, TRUE)

	; Press & hold left mouse button
	iLock = LeftMouseButtonLock ()
	if iLock != POINTER_ATTACHED then
		iLock = LeftMouseButtonLock ()
	endIf

	; Step 1: break Qt5 drag threshold and let Qt5 enter OLE drag loop
	MoveTo (iSrcX, iBreakY)
	Delay (1, TRUE)

	; Step 2: smooth interpolated moves so Qt5 updates dropIndicatorPosition
	iSteps = 8
	iStep = 1
	while iStep <= iSteps
		iCurX = iSrcX + ((iDstX - iSrcX) * iStep) / iSteps
		iCurY = iBreakY + ((iDstY - iBreakY) * iStep) / iSteps
		MoveTo (iCurX, iCurY)
		if iStep == 4 then
			Delay (1, TRUE)
		endIf
		iStep = iStep + 1
	endWhile
	MoveTo (iDstX, iDstY)
	Delay (1, TRUE)

	; Step 3: release left mouse button to complete drop (guarantee POINTER_DETACHED)
	iLock = LeftMouseButtonLock ()
	if iLock == POINTER_ATTACHED then
		LeftMouseButtonLock ()
	endIf

	RestoreCursor ()
	Delay (2, TRUE)
	return TRUE
EndFunction

Int Function MoveSinglePlaylistRow (object oTree, int iSrcIdx, int iDstIdx, int bPlaceAfter)
	var
		collection colRows,
		int iCount,
		object oTreeRect,
		int iHeaderH,
		object oSrc,
		object oDst,
		object oScroll

	if iSrcIdx == iDstIdx then
		return TRUE
	endIf
	if !bPlaceAfter && iSrcIdx == iDstIdx - 1 then
		return TRUE
	endIf
	if bPlaceAfter && iSrcIdx == iDstIdx + 1 then
		return TRUE
	endIf

	colRows = GetPlaylistRows (oTree, Null ())
	iCount = CollectionItemCount (colRows)
	if iSrcIdx < 0 || iSrcIdx >= iCount || iDstIdx < 0 || iDstIdx >= iCount then
		return FALSE
	endIf

	oTreeRect = oTree.BoundingRectangle
	iHeaderH = GetTreeHeaderHeight (oTree)

	oSrc = colRows [IntToString (iSrcIdx)]
	if !IsRowVisibleInTree (oSrc, oTreeRect, iHeaderH) then
		oScroll = oSrc.GetScrollItemPattern ()
		if oScroll then
			oScroll.ScrollIntoView ()
			Delay (1)
		endIf
		colRows = GetPlaylistRows (oTree, Null ())
		if iSrcIdx >= CollectionItemCount (colRows) then
			return FALSE
		endIf
		oSrc = colRows [IntToString (iSrcIdx)]
	endIf

	oDst = colRows [IntToString (iDstIdx)]
	if !IsRowVisibleInTree (oDst, oTreeRect, iHeaderH) then
		oScroll = oDst.GetScrollItemPattern ()
		if oScroll then
			oScroll.ScrollIntoView ()
			Delay (1)
		endIf
		colRows = GetPlaylistRows (oTree, Null ())
		iCount = CollectionItemCount (colRows)
		if iSrcIdx >= iCount || iDstIdx >= iCount then
			return FALSE
		endIf
		oSrc = colRows [IntToString (iSrcIdx)]
		oDst = colRows [IntToString (iDstIdx)]
	endIf

	if !IsRowVisibleInTree (oSrc, oTreeRect, iHeaderH) || !IsRowVisibleInTree (oDst, oTreeRect, iHeaderH) then
		return FALSE
	endIf

	; When placing below a non-last row, dropping AboveItem on the next row is 100% equivalent and most reliable
	if bPlaceAfter && (iDstIdx + 1) < iCount && IsRowVisibleInTree (colRows [IntToString (iDstIdx + 1)], oTreeRect, iHeaderH) then
		return DragVisiblePlaylistRow (oSrc, colRows [IntToString (iDstIdx + 1)], FALSE, oTreeRect, FALSE)
	endIf

	return DragVisiblePlaylistRow (oSrc, oDst, bPlaceAfter, oTreeRect, (iDstIdx == iCount - 1))
EndFunction

Void Function ExecutePlaylistPasteDelayed ()
	var
		object oFocus,
		object oTree,
		collection colRows,
		int bAfter,
		int iTargetIdx,
		string sAnchorSig,
		int iAnchorIdx,
		string sTargetTitle,
		string sFirstCutTitle,
		string sMovedTitle,
		int iActualMoved,
		int bAttemptedMove,
		int iFinalFocus,
		int iStep,
		int iExpectedSrc,
		string sSrcSig,
		int iSrcIdx,
		int iDstIdx,
		int bAlreadyInPlace,
		int iNewSrcIdx,
		int iNewDstIdx,
		int iMovedNowIdx,
		int iNewAnchorIdx,
		string sItemLabel,
		string sMsg

	g_iPlPasteTimer = 0
	if g_iPlCutCount <= 0 then
		return
	endIf
	bAfter = g_bPlPasteAfter

	oFocus = GetFocusedUIAElement ()
	oTree = GetTrackContainerForElement (oFocus)
	if !oTree then
		SayMessage (OT_ERROR, msgPlCannotPasteHere)
		return
	endIf
	oFocus = ResolveFocusedPlaylistItem (oTree, oFocus)
	if !oFocus then
		SayMessage (OT_ERROR, msgPlCannotPasteHere)
		return
	endIf

	colRows = GetPlaylistRows (oTree, oFocus)
	iTargetIdx = GetPlaylistRowIndex (colRows, oFocus)
	if iTargetIdx < 0 || iTargetIdx >= CollectionItemCount (colRows) then
		SayMessage (OT_ERROR, msgPlCannotPasteHere)
		return
	endIf

	sAnchorSig = GetPlaylistRowSignature (colRows [IntToString (iTargetIdx)])
	iAnchorIdx = iTargetIdx
	sTargetTitle = GetSignatureTitle (sAnchorSig)
	sFirstCutTitle = GetSignatureTitle (g_colPlCutSigs ["0"])
	sMovedTitle = ""

	iActualMoved = 0
	bAttemptedMove = FALSE
	iFinalFocus = iTargetIdx
	iStep = 0
	while iStep < g_iPlCutCount
		sSrcSig = g_colPlCutSigs [IntToString (iStep)]
		iExpectedSrc = g_colPlCutIdx [IntToString (iStep)]

		colRows = GetPlaylistRows (oTree, Null ())
		iSrcIdx = FindRowBySignature (colRows, sSrcSig, iExpectedSrc)
		iDstIdx = FindRowBySignature (colRows, sAnchorSig, iAnchorIdx)

		if iSrcIdx >= 0 && iDstIdx >= 0 && iSrcIdx != iDstIdx then
			bAlreadyInPlace = ((!bAfter && iSrcIdx == iDstIdx - 1) || (bAfter && iSrcIdx == iDstIdx + 1))
			if !bAlreadyInPlace then
				bAttemptedMove = TRUE
				if MoveSinglePlaylistRow (oTree, iSrcIdx, iDstIdx, bAfter) then
					; Verify move took effect; retry once if Qt5 missed the drop
					colRows = GetPlaylistRows (oTree, Null ())
					iNewSrcIdx = FindRowBySignature (colRows, sSrcSig, iDstIdx)
					iNewDstIdx = FindRowBySignature (colRows, sAnchorSig, iDstIdx)
					if iNewSrcIdx == iSrcIdx && iNewDstIdx == iDstIdx then
						Delay (1, TRUE)
						MoveSinglePlaylistRow (oTree, iSrcIdx, iDstIdx, bAfter)
						colRows = GetPlaylistRows (oTree, Null ())
						iNewSrcIdx = FindRowBySignature (colRows, sSrcSig, iDstIdx)
						iNewDstIdx = FindRowBySignature (colRows, sAnchorSig, iDstIdx)
					endIf
					if iNewSrcIdx != iSrcIdx || iNewDstIdx != iDstIdx then
						if StringIsBlank (sMovedTitle) then
							sMovedTitle = GetSignatureTitle (sSrcSig)
						endIf
						iActualMoved = iActualMoved + 1
					endIf
				endIf
			endIf

			colRows = GetPlaylistRows (oTree, Null ())
			iMovedNowIdx = FindRowBySignature (colRows, sSrcSig, iDstIdx)
			if iMovedNowIdx >= 0 then
				iFinalFocus = iMovedNowIdx
			endIf

			if bAfter then
				; Next item lands immediately below the item we just moved
				sAnchorSig = sSrcSig
				if iMovedNowIdx >= 0 then
					iAnchorIdx = iMovedNowIdx
				else
					iAnchorIdx = iDstIdx
				endIf
			else
				iNewAnchorIdx = FindRowBySignature (colRows, sAnchorSig, iDstIdx)
				if iNewAnchorIdx >= 0 then
					iAnchorIdx = iNewAnchorIdx
				endIf
			endIf
		endIf
		iStep = iStep + 1
	endWhile

	ResetPlaylistSelection ()

	if iActualMoved <= 0 then
		if bAttemptedMove then
			SayMessage (OT_ERROR, msgPlMoveFailed)
			BrailleMessage (msgPlMoveFailed)
		else
			SayMessage (OT_STATUS, msgPlAlreadyInPosition)
			BrailleMessage (msgPlAlreadyInPosition)
		endIf
		return
	endIf

	; Refocus moved track cleanly
	colRows = GetPlaylistRows (oTree, Null ())
	if iFinalFocus >= 0 && iFinalFocus < CollectionItemCount (colRows) then
		oFocus = colRows [IntToString (iFinalFocus)]
		FocusPlaylistRow (oFocus)
	endIf

	if iActualMoved == 1 then
		if !StringIsBlank (sMovedTitle) then
			sItemLabel = sMovedTitle
		elif !StringIsBlank (sFirstCutTitle) then
			sItemLabel = sFirstCutTitle
		else
			sItemLabel = msgPlOneItem
		endIf
	else
		sItemLabel = FormatString (msgPlManyItems, IntToString (iActualMoved))
	endIf

	if bAfter then
		if !StringIsBlank (sTargetTitle) then
			sMsg = FormatString (msgPlMovedBelowTarget, sItemLabel, sTargetTitle)
		else
			sMsg = FormatString (msgPlMovedBelowFocused, sItemLabel)
		endIf
	else
		if !StringIsBlank (sTargetTitle) then
			sMsg = FormatString (msgPlMovedAboveTarget, sItemLabel, sTargetTitle)
		else
			sMsg = FormatString (msgPlMovedAboveFocused, sItemLabel)
		endIf
	endIf
	SayMessage (OT_STATUS, sMsg)
	BrailleMessage (sMsg)
EndFunction

Int Function TryCutPlaylistTracks (int bExplicitKey)
	var
		object oFocus,
		object oTree,
		collection colRows,
		int iCount,
		int iIdx,
		int i,
		int iCutIdx,
		string sSig,
		string sTitle,
		string sMsg

	oFocus = GetFocusedUIAElement ()
	if !oFocus || oFocus.ControlType == UIA_EditControlTypeId || IsInMenu () then
		return FALSE
	endIf
	if IsInSourcesSidebar (oFocus) then
		if bExplicitKey then
			SayMessage (OT_STATUS, msgPlMoveToTracksCut)
			return TRUE
		endIf
		return FALSE
	endIf

	oTree = GetTrackContainerForElement (oFocus)
	if !oTree then
		if bExplicitKey && g_bAnchoredPlaylist then
			SayMessage (OT_STATUS, msgPlFocusTracksFirst)
			return TRUE
		endIf
		return FALSE
	endIf
	oFocus = ResolveFocusedPlaylistItem (oTree, oFocus)

	colRows = GetPlaylistRows (oTree, oFocus)
	iCount = CollectionItemCount (colRows)
	if iCount == 0 then
		SayMessage (OT_STATUS, msgPlEmpty)
		return TRUE
	endIf

	iIdx = GetPlaylistRowIndex (colRows, oFocus)
	g_colPlCutSigs = new collection
	g_colPlCutIdx = new collection
	g_sPlCutRows = ""
	g_iPlCutCount = 0

	; Collect selected rows in ascending order; fall back to focused row if none selected
	if CountIndexList (g_sPlSelectedRows) > 0 then
		i = 0
		while i < iCount
			if IsRowInIndexList (g_sPlSelectedRows, i) then
				sSig = GetPlaylistRowSignature (colRows [IntToString (i)])
				g_colPlCutSigs [IntToString (g_iPlCutCount)] = sSig
				g_colPlCutIdx [IntToString (g_iPlCutCount)] = i
				g_sPlCutRows = AddRowToIndexList (g_sPlCutRows, i)
				g_iPlCutCount = g_iPlCutCount + 1
			endIf
			i = i + 1
		endWhile
	endIf

	if g_iPlCutCount == 0 then
		if iIdx < 0 || iIdx >= iCount then
			SayMessage (OT_STATUS, msgPlNoTrackFocused)
			return TRUE
		endIf
		sSig = GetPlaylistRowSignature (colRows [IntToString (iIdx)])
		g_colPlCutSigs ["0"] = sSig
		g_colPlCutIdx ["0"] = iIdx
		g_sPlCutRows = AddRowToIndexList ("", iIdx)
		g_iPlCutCount = 1
	endIf

	if g_iPlCutCount == 1 then
		sTitle = GetSignatureTitle (g_colPlCutSigs ["0"])
		if StringIsBlank (sTitle) then
			sTitle = msgPlOneItem
		endIf
		sMsg = FormatString (msgPlCutOne, sTitle)
	else
		sMsg = FormatString (msgPlCutMany, IntToString (g_iPlCutCount))
	endIf
	SayMessage (OT_STATUS, sMsg)
	BrailleMessage (sMsg)
	return TRUE
EndFunction

Int Function MovePlaylistFocusStep (int bDown)
	var
		object oFocus,
		object oTree,
		collection colRows,
		int iCount,
		int iIdx,
		int iNext,
		object oTarget,
		object oScroll

	oFocus = GetFocusedUIAElement ()
	if !oFocus || oFocus.ControlType == UIA_EditControlTypeId || IsInMenu () then
		return FALSE
	endIf
	oTree = GetTrackContainerForElement (oFocus)
	if !oTree then
		return FALSE
	endIf
	oFocus = ResolveFocusedPlaylistItem (oTree, oFocus)

	colRows = GetPlaylistRows (oTree, oFocus)
	iCount = CollectionItemCount (colRows)
	if iCount == 0 then
		return TRUE
	endIf
	iIdx = GetPlaylistRowIndex (colRows, oFocus)
	if iIdx < 0 then
		iNext = 0
	elif bDown then
		iNext = iIdx + 1
	else
		iNext = iIdx - 1
	endIf

	if iNext < 0 || iNext >= iCount then
		Beep ()
		return TRUE
	endIf

	oTarget = colRows [IntToString (iNext)]
	FocusPlaylistRow (oTarget)
	return TRUE
EndFunction

; =============================================================================
; SECTION 9: Qt5 Editable Text Engine (Port of qtEditableText)
; =============================================================================

Int Function IsInQtEditableText ()
	var
		handle hFocus,
		string sClass,
		object oFocus

	if UserBufferIsActive () || IsInMenu () then
		return FALSE
	endIf
	hFocus = GetFocus ()
	sClass = GetWindowClass (hFocus)
	if sClass != VLC_CLASS_MAIN && sClass != VLC_CLASS_TOOL then
		return FALSE
	endIf
	oFocus = GetFocusedUIAElement ()
	if !oFocus then
		return FALSE
	endIf
	if oFocus.ControlType == UIA_EditControlTypeId then
		return TRUE
	endIf
	return FALSE
EndFunction

String Function GetQtEditIdentity (object oEdit)
	if !oEdit then
		return ""
	endIf
	return IntToString (GetFocus ()) + "|" + oEdit.AutomationId + "|" + oEdit.Name
EndFunction

Void Function SyncQtEditState (object oEdit)
	var
		string sId,
		string sVal,
		int iLen

	if !oEdit then
		return
	endIf
	sId = GetQtEditIdentity (oEdit)
	sVal = GetElementValue (oEdit)
	iLen = StringLength (sVal)

	if sId != g_sLastEditIdentity then
		g_sLastEditIdentity = sId
		g_sLastEditValue = sVal
		g_iFakeCaret = iLen
		g_iStartSelection = -1
		g_sTypeBuffer = ""
	else
		g_sLastEditValue = sVal
		if g_iFakeCaret > iLen then
			g_iFakeCaret = iLen
		endIf
		if g_iFakeCaret < 0 then
			g_iFakeCaret = 0
		endIf
	endIf
EndFunction

Int Function IsAlphanumericChar (string sCh)
	if StringLength (sCh) != 1 then
		return FALSE
	endIf
	return (StringContains (VLC_ALPHANUM, sCh) > 0)
EndFunction

Int Function IsPunctuationChar (string sCh)
	if StringLength (sCh) != 1 then
		return FALSE
	endIf
	return (StringContains (VLC_PUNCTUATION, sCh) > 0)
EndFunction

Int Function AbsDiff (int a, int b)
	if a > b then
		return a - b
	endIf
	return b - a
EndFunction

Void Function UpdateQtEditBraille (string sVal)
	if !StringIsBlank (sVal) then
		BrailleMessage (sVal)
	endIf
EndFunction

Void Function QtSpeakCharAt (string sVal, int iZeroBasedIdx)
	var
		string sCh

	if iZeroBasedIdx < 0 || iZeroBasedIdx >= StringLength (sVal) then
		SayMessage (OT_CHAR, msgBlank)
		return
	endIf
	sCh = SubString (sVal, iZeroBasedIdx + 1, 1)
	if sCh == " " then
		SayMessage (OT_CHAR, msgSpace)
	else
		SayMessage (OT_CHAR, sCh)
	endIf
EndFunction

Void Function QtSpeakRange (string sVal, int iStartZero, int iEndZero)
	var
		int iFrom,
		int iTo,
		int iLen,
		string sSlice

	if iStartZero < iEndZero then
		iFrom = iStartZero
		iTo = iEndZero
	else
		iFrom = iEndZero
		iTo = iStartZero
	endIf
	if iFrom < 0 then
		iFrom = 0
	endIf
	if iTo > StringLength (sVal) then
		iTo = StringLength (sVal)
	endIf
	iLen = iTo - iFrom
	if iLen <= 0 then
		return
	endIf
	sSlice = SubString (sVal, iFrom + 1, iLen)
	if !StringIsBlank (sSlice) then
		SayMessage (OT_STRING, sSlice)
	endIf
EndFunction

Void Function QtRemoveSelection (string sOldValue)
	if g_iStartSelection < 0 || g_iFakeCaret == g_iStartSelection || StringIsBlank (sOldValue) then
		return
	endIf
	QtSpeakRange (sOldValue, g_iStartSelection, g_iFakeCaret)
	if g_iStartSelection < g_iFakeCaret then
		g_iFakeCaret = g_iStartSelection
	endIf
	SayMessage (OT_STATUS, msgSelectionRemoved)
	g_iStartSelection = -1
EndFunction

Void Function QtMoveNextWord (string sVal, int bSelection)
	var
		int iLen,
		int iOldCaret,
		int iWordEnd,
		string sCh

	iLen = StringLength (sVal)
	if iLen == 0 || g_iFakeCaret >= iLen then
		return
	endIf
	iOldCaret = g_iFakeCaret
	sCh = SubString (sVal, g_iFakeCaret + 1, 1)

	if IsPunctuationChar (sCh) then
		while g_iFakeCaret < iLen && IsPunctuationChar (SubString (sVal, g_iFakeCaret + 1, 1))
			g_iFakeCaret = g_iFakeCaret + 1
		endWhile
		while g_iFakeCaret < iLen && SubString (sVal, g_iFakeCaret + 1, 1) == " "
			g_iFakeCaret = g_iFakeCaret + 1
		endWhile
	else
		while g_iFakeCaret < iLen && IsAlphanumericChar (SubString (sVal, g_iFakeCaret + 1, 1))
			g_iFakeCaret = g_iFakeCaret + 1
		endWhile
		while g_iFakeCaret < iLen && SubString (sVal, g_iFakeCaret + 1, 1) == " "
			g_iFakeCaret = g_iFakeCaret + 1
		endWhile
	endIf

	if bSelection then
		QtSpeakRange (sVal, iOldCaret, g_iFakeCaret)
	else
		if g_iFakeCaret < iLen then
			iWordEnd = g_iFakeCaret
			while iWordEnd < iLen && SubString (sVal, iWordEnd + 1, 1) != " "
				iWordEnd = iWordEnd + 1
			endWhile
			QtSpeakRange (sVal, g_iFakeCaret, iWordEnd)
		endIf
	endIf
EndFunction

Void Function QtMovePreviousWord (string sVal, int bSelection)
	var
		int iLen,
		int iOldCaret,
		string sCh,
		int bGroupAlpha

	iLen = StringLength (sVal)
	if iLen == 0 || g_iFakeCaret < 1 then
		return
	endIf
	if g_iFakeCaret > iLen then
		g_iFakeCaret = iLen
	endIf
	iOldCaret = g_iFakeCaret

	; Step back over trailing spaces
	while g_iFakeCaret > 0 && SubString (sVal, g_iFakeCaret, 1) == " "
		g_iFakeCaret = g_iFakeCaret - 1
	endWhile

	if g_iFakeCaret > 0 then
		sCh = SubString (sVal, g_iFakeCaret, 1)
		bGroupAlpha = IsAlphanumericChar (sCh)
		if bGroupAlpha then
			while g_iFakeCaret > 0 && IsAlphanumericChar (SubString (sVal, g_iFakeCaret, 1))
				g_iFakeCaret = g_iFakeCaret - 1
			endWhile
		elif IsPunctuationChar (sCh) then
			while g_iFakeCaret > 0 && IsPunctuationChar (SubString (sVal, g_iFakeCaret, 1))
				g_iFakeCaret = g_iFakeCaret - 1
			endWhile
		endIf
	endIf

	QtSpeakRange (sVal, g_iFakeCaret, iOldCaret)
EndFunction

; =============================================================================
; SECTION 9B: Go to Time Dialog (Control+T)
; VLC's time field exposes neither a name nor a value, and moving between its
; hours, minutes and seconds fires no focus event. So the script keeps the time
; itself, speaks it, and types it into VLC's field after every change.
; =============================================================================

Int Function IsGoToTimeElement (object oElem)
	if !oElem || GetWindowClass (GetFocus ()) != VLC_CLASS_TOOL then
		return FALSE
	endIf
	if oElem.ControlType != UIA_SpinnerControlTypeId && GetLegacyRole (oElem) != VLC_MSAA_ROLE_SPINBUTTON then
		return FALSE
	endIf
	; Every other VLC spin box exposes its value
	return StringIsBlank (GetElementValue (oElem))
EndFunction

Int Function IsGoToWindowFocused ()
	; Runs on ordinary keys, so the cheap checks come first
	if !g_hGoToWnd then
		return FALSE
	endIf
	if g_hGoToWnd != GetFocus () then
		return FALSE
	endIf
	if UserBufferIsActive () || IsInMenu () then
		return FALSE
	endIf
	return TRUE
EndFunction

Int Function IsInGoToTimeField ()
	if !IsGoToWindowFocused () then
		return FALSE
	endIf
	return IsGoToTimeElement (GetFocusedUIAElement ())
EndFunction

Int Function IsGoToResetButton ()
	var
		object oFocus

	if !IsGoToWindowFocused () then
		return FALSE
	endIf
	oFocus = GetFocusedUIAElement ()
	if !oFocus then
		return FALSE
	endIf
	if oFocus.ControlType != UIA_ButtonControlTypeId && GetLegacyRole (oFocus) != VLC_MSAA_ROLE_PUSHBUTTON then
		return FALSE
	endIf
	; Only the reset button, which has just an icon, has a tooltip
	return !StringIsBlank (GetElementDescription (oFocus))
EndFunction

Int Function GetPlaybackSeconds ()
	var
		handle hMain,
		string sRaw,
		string sElapsed,
		int iSeconds,
		int iTotal

	hMain = GetVlcMainWindowHandle ()
	if !hMain then
		hMain = g_hMainWndCache
	endIf
	if !hMain then
		return 0
	endIf
	sRaw = GetStatusBarTimeRaw (GetUIAElementForHandle (hMain))
	if !StringContains (sRaw, "/") then
		return 0
	endIf
	sElapsed = TrimString (StringSegment (sRaw, "/", 1))
	iSeconds = ParseTimeToSeconds (sElapsed)
	if iSeconds < 0 then
		return 0
	endIf
	if StringLeft (sElapsed, 1) == "-" then
		; VLC is showing the remaining time instead of the elapsed time
		iTotal = ParseTimeToSeconds (StringSegment (sRaw, "/", 2))
		if iTotal < 0 then
			return 0
		endIf
		iSeconds = iTotal - iSeconds
	endIf
	if iSeconds < 0 then
		return 0
	endIf
	if iSeconds > 86399 then
		return 86399
	endIf
	return iSeconds
EndFunction

Void Function GoToSetTime (int iTotalSeconds)
	g_iGoToHours = iTotalSeconds / 3600
	g_iGoToMinutes = (iTotalSeconds % 3600) / 60
	g_iGoToSeconds = iTotalSeconds % 60
	g_iGoToPart = VLC_GOTO_HOURS
	g_iGoToFirstDigit = -1
	g_bGoToChanged = FALSE
EndFunction

Void Function GoToInit ()
	g_hGoToWnd = GetFocus ()
	GoToSetTime (GetPlaybackSeconds ())
EndFunction

Int Function GoToGetValue ()
	if g_iGoToPart == VLC_GOTO_HOURS then
		return g_iGoToHours
	elif g_iGoToPart == VLC_GOTO_MINUTES then
		return g_iGoToMinutes
	endIf
	return g_iGoToSeconds
EndFunction

Void Function GoToSetValue (int iValue)
	if g_iGoToPart == VLC_GOTO_HOURS then
		g_iGoToHours = iValue
	elif g_iGoToPart == VLC_GOTO_MINUTES then
		g_iGoToMinutes = iValue
	else
		g_iGoToSeconds = iValue
	endIf
EndFunction

Int Function GoToGetMaximum ()
	if g_iGoToPart == VLC_GOTO_HOURS then
		return 23
	endIf
	return 59
EndFunction

String Function GoToTimeText ()
	return ComposeTime (FormatSecondsToTimeStr (g_iGoToHours * 3600 + g_iGoToMinutes * 60 + g_iGoToSeconds))
EndFunction

String Function GoToPartText ()
	var
		string sPart

	if g_iGoToPart == VLC_GOTO_HOURS then
		sPart = msgGoToHours
	elif g_iGoToPart == VLC_GOTO_MINUTES then
		sPart = msgGoToMinutes
	else
		sPart = msgGoToSeconds
	endIf
	return FormatString (msgGoToPartValue, sPart, IntToString (GoToGetValue ()))
EndFunction

Void Function GoToSay (string sMsg)
	SayMessage (OT_STATUS, sMsg)
	BrailleMessage (sMsg)
EndFunction

Void Function GoToSayPart ()
	GoToSay (GoToPartText ())
EndFunction

Void Function GoToPostKey (int iKey, int iScanCode, int bExtended)
	var
		int iInfo

	; Posted straight to the dialog, not simulated with TypeKey: VLC then gets
	; every key, in this order
	iInfo = 1 + iScanCode * 65536
	if bExtended then
		iInfo = iInfo + 16777216
	endIf
	PostMessage (g_hGoToWnd, VLC_WM_KEYDOWN, iKey, iInfo)
	; Bits 30 and 31, already down and being released
	PostMessage (g_hGoToWnd, VLC_WM_KEYUP, iKey, iInfo - 1073741824)
EndFunction

Int Function GoToDigitScanCode (int iDigit)
	; Number pad: 7 8 9 are 0x47 to 0x49, 4 5 6 are 0x4B to 0x4D, 1 2 3 are
	; 0x4F to 0x51 and 0 is 0x52
	if iDigit == 0 then
		return 82
	elif iDigit <= 3 then
		return 78 + iDigit
	elif iDigit <= 6 then
		return 71 + iDigit
	endIf
	return 64 + iDigit
EndFunction

Void Function GoToPostTwoDigits (int iValue)
	GoToPostKey (VLC_VK_NUMPAD0 + iValue / 10, GoToDigitScanCode (iValue / 10), FALSE)
	GoToPostKey (VLC_VK_NUMPAD0 + iValue % 10, GoToDigitScanCode (iValue % 10), FALSE)
EndFunction

Void Function GoToTypeIntoVlc ()
	; Home goes to the hours, and two Deletes clear them. VLC goes to the next
	; part after every two digits. No Control or Shift: VLC ignores the digits
	; if a modifier is lost or held.
	g_bGoToChanged = TRUE
	GoToPostKey (VLC_VK_HOME, VLC_SC_HOME, TRUE)
	GoToPostKey (VLC_VK_DELETE, VLC_SC_DELETE, TRUE)
	GoToPostKey (VLC_VK_DELETE, VLC_SC_DELETE, TRUE)
	GoToPostTwoDigits (g_iGoToHours)
	GoToPostTwoDigits (g_iGoToMinutes)
	GoToPostTwoDigits (g_iGoToSeconds)
EndFunction

Void Function GoToConfirmTime ()
	; Before Enter or Tab: repeats the time if the user has changed it, because
	; VLC ignores what was typed while Control was held (Control+Up/Down Arrow)
	if g_bGoToChanged then
		GoToTypeIntoVlc ()
	endIf
EndFunction

Void Function GoToConfirmTimeDelayed ()
	var
		int bControl,
		int bShift,
		int bToggle

	g_iGoToTimer = 0
	if !IsInGoToTimeField () then
		return
	endIf
	GetKeyState ("Control", bControl, bToggle)
	GetKeyState ("Shift", bShift, bToggle)
	if bControl || bShift then
		g_iGoToTimer = ScheduleFunction ("GoToConfirmTimeDelayed", VLC_DELAY_SHORT)
		return
	endIf
	GoToConfirmTime ()
EndFunction

Void Function GoToTypeDigit (int iDigit)
	var
		int iValue,
		int bComplete,
		string sMsg

	if g_iGoToFirstDigit < 0 then
		iValue = iDigit
		bComplete = (iDigit * 10 > GoToGetMaximum ())
	else
		iValue = g_iGoToFirstDigit * 10 + iDigit
		if iValue > GoToGetMaximum () then
			Beep ()
			GoToSay (FormatString (msgGoToMaximum, IntToString (GoToGetMaximum ())))
			return
		endIf
		bComplete = TRUE
	endIf

	GoToSetValue (iValue)
	if bComplete then
		g_iGoToFirstDigit = -1
	else
		g_iGoToFirstDigit = iDigit
	endIf
	GoToTypeIntoVlc ()

	sMsg = IntToString (iDigit)
	if bComplete then
		if g_iGoToPart < VLC_GOTO_SECONDS then
			g_iGoToPart = g_iGoToPart + 1
			sMsg = sMsg + ", " + GoToPartText ()
		else
			sMsg = sMsg + ", " + GoToTimeText ()
		endIf
	endIf
	GoToSay (sMsg)
EndFunction

Void Function GoToSelectPart (int iPart)
	; Repeats the current part at the ends
	g_iGoToFirstDigit = -1
	if iPart >= VLC_GOTO_HOURS && iPart <= VLC_GOTO_SECONDS then
		g_iGoToPart = iPart
	endIf
	GoToSayPart ()
EndFunction

Void Function GoToChangeValue (int iStep)
	var
		int iValue

	g_iGoToFirstDigit = -1
	iValue = GoToGetValue () + iStep
	if iValue < 0 then
		iValue = 0
	elif iValue > GoToGetMaximum () then
		iValue = GoToGetMaximum ()
	endIf
	GoToSetValue (iValue)
	GoToTypeIntoVlc ()
	GoToSay (IntToString (iValue))
EndFunction

Void Function GoToClearPart ()
	g_iGoToFirstDigit = -1
	GoToSetValue (0)
	GoToTypeIntoVlc ()
	GoToSayPart ()
EndFunction

Void Function GoToTab ()
	if g_iGoToPart < VLC_GOTO_SECONDS then
		GoToSelectPart (g_iGoToPart + 1)
		return
	endIf
	; Leave the field: VLC itself has to go through hours, minutes and seconds
	g_iGoToFirstDigit = -1
	GoToConfirmTime ()
	GoToPostKey (VLC_VK_HOME, VLC_SC_HOME, TRUE)
	GoToPostKey (VLC_VK_TAB, VLC_SC_TAB, FALSE)
	GoToPostKey (VLC_VK_TAB, VLC_SC_TAB, FALSE)
	GoToPostKey (VLC_VK_TAB, VLC_SC_TAB, FALSE)
EndFunction

Void Function GoToShiftTab ()
	if g_iGoToPart > VLC_GOTO_HOURS then
		GoToSelectPart (g_iGoToPart - 1)
		return
	endIf
	; Leave the field from the hours, the first part for VLC as well
	g_iGoToFirstDigit = -1
	GoToPostKey (VLC_VK_HOME, VLC_SC_HOME, TRUE)
	TypeCurrentScriptKey ()
EndFunction

Void Function GoToResetPressed ()
	; The reset button's key has been passed to VLC, which sets its field to 0
	GoToSetTime (0)
	GoToSay (GoToTimeText ())
EndFunction

; =============================================================================
; SECTION 10: Core JAWS Events (Focus, Value Change, Key Pressed, Object Text)
; =============================================================================

Void Function FocusChangedEventEx (handle hwndFocus, int nObject, int nChild, handle hwndPrevFocus, int nPrevObject, int nPrevChild, int nChangeDepth)
	var
		object oFocus,
		object oParent,
		object oPrev,
		object oMain,
		handle hMain,
		string sName,
		string sDesc,
		string sVal,
		int iType,
		int iRole,
		int iState,
		int bNewGoTo

	; Forget the Go to Time dialog once it is closed, so that it starts from the
	; playback time next time. While it is still open, keep the entered time.
	if g_hGoToWnd && hwndFocus != g_hGoToWnd then
		if !IsWindowVisible (g_hGoToWnd) then
			g_hGoToWnd = Null ()
		endIf
	endIf

	; Keep UIA listeners attached to the active VLC main window
	AttachVlcUIAEvents ()
	InvalidateControlsCache ()
	hMain = GetVlcMainWindowHandle ()
	if hMain then
		g_hMainWndCache = hMain
		oMain = GetUIAElementForHandle (hMain)
		g_bAnchoredPlaylist = IsAnchoredPlaylistVisible (oMain)
	endIf

	oFocus = GetFocusedUIAElement ()
	if oFocus then
		iType = oFocus.ControlType
		iRole = GetLegacyRole (oFocus)
		iState = GetLegacyState (oFocus)

		; 1) Redirect if focus landed on an invisible control
		if (iState & VLC_MSAA_STATE_INVISIBLE) then
			hMain = GetVlcMainWindowHandle ()
			if hMain then
				SetFocus (hMain)
			endIf
		endIf

		; 2) Main window MenuBar accidentally receiving focus -> restore to main window and speak title
		if iType == UIA_MenuBarControlTypeId || iRole == VLC_MSAA_ROLE_MENUBAR then
			hMain = GetVlcMainWindowHandle ()
			if hMain then
				oMain = GetUIAElementForHandle (hMain)
				if IsMainWindowElement (oMain) then
					SetFocus (hMain)
					sName = TrimString (oMain.Name)
					if StringIsBlank (sName) then
						sName = TrimString (GetWindowName (hMain))
					endIf
					if !StringIsBlank (sName) then
						SayMessage (OT_DIALOG_NAME, sName)
						BrailleMessage (sName)
					endIf
					return
				endIf
			endIf
		endIf

		; 3) Main window focused -> announce window title instead of current playback control
		if IsMainWindowElement (oFocus) then
			sName = TrimString (oFocus.Name)
			if StringIsBlank (sName) then
				sName = TrimString (GetWindowName (hwndFocus))
			endIf
			if !StringIsBlank (sName) then
				SayMessage (OT_DIALOG_NAME, sName)
				BrailleMessage (sName)
			endIf
			return
		endIf

		; 4) Anchored playlist / VLC pane handling
		if oFocus.ClassName == VLC_CLASS_MAIN
		&& (iType == UIA_PaneControlTypeId || iRole == VLC_MSAA_ROLE_PANE || iRole == VLC_MSAA_ROLE_BORDER) then
			oParent = GetParentElement (oFocus)
			if oParent && oParent.Name == VLC_WND_PLAYLIST then
				if g_bAnchoredPlaylist then
					g_bAnchoredPlaylist = FALSE
					hMain = GetVlcMainWindowHandle ()
					if hMain then
						SetFocus (hMain)
						MoveToPlaybackItem (g_iTpItemIndex)
						return
					endIf
				else
					g_bAnchoredPlaylist = TRUE
					SayMessage (OT_DIALOG_NAME, msgPlaylist)
					BrailleMessage (msgPlaylist)
					return
				endIf
			elif !StringIsBlank (oFocus.Name) then
				if oFocus.Name == VLC_WND_PLAYLIST then
					SayMessage (OT_DIALOG_NAME, msgPlaylist)
				else
					SayMessage (OT_DIALOG_NAME, StripHtmlTags (oFocus.Name))
				endIf
				SpeakPaneStaticTexts (oFocus)
				return
			endIf
		endIf

		; 4b) Playlist track item focus -> always speak Title, Duration (plus cut/selected tag if marked)
		if IsTrackItemType (iType) || IsTrackContainerType (iType) then
			oParent = GetTrackContainerForElement (oFocus)
			if oParent then
				oPrev = ResolveFocusedPlaylistItem (oParent, oFocus)
				if oPrev then
					if SpeakPlaylistTrackRow (oParent, oPrev) then
						return
					elif !StringIsBlank (g_sPlSelectedRows) || !StringIsBlank (g_sPlCutRows) then
						iRole = GetPlaylistRowIndex (GetPlaylistRows (oParent, oPrev), oPrev)
						FocusChangedEventEx (hwndFocus, nObject, nChild, hwndPrevFocus, nPrevObject, nPrevChild, nChangeDepth)
						if IsRowInIndexList (g_sPlCutRows, iRole) then
							SayMessage (OT_STATUS, msgCutTag)
						elif IsRowInIndexList (g_sPlSelectedRows, iRole) then
							SayMessage (OT_STATUS, msgSelected)
						endIf
						return
					endIf
				endIf
			endIf
		endIf

		; 4c) Go to Time dialog -> speak the time kept by the script, and name the reset button
		if IsGoToTimeElement (oFocus) then
			bNewGoTo = (g_hGoToWnd != GetFocus ())
			if bNewGoTo then
				GoToInit ()
			endIf
			g_sLastSpinValue = ""
			FocusChangedEventEx (hwndFocus, nObject, nChild, hwndPrevFocus, nPrevObject, nPrevChild, nChangeDepth)
			GoToSayPart ()
			if bNewGoTo then
				sVal = FormatString (msgGoToCurrentTime, GoToTimeText ())
				SayMessage (OT_STATUS, sVal)
				BrailleMessage (GoToPartText () + "; " + sVal)
			endIf
			return
		endIf
		if IsGoToResetButton () then
			sDesc = TrimString (GetElementDescription (oFocus) + " " + oFocus.LocalizedControlType)
			SayMessage (OT_CONTROL_NAME, sDesc)
			BrailleMessage (sDesc)
			return
		endIf

		; 5) Spin button focus -> announce value immediately
		if iType == UIA_SpinnerControlTypeId || iRole == VLC_MSAA_ROLE_SPINBUTTON then
			sVal = GetElementValue (oFocus)
			g_sLastSpinValue = sVal
			FocusChangedEventEx (hwndFocus, nObject, nChild, hwndPrevFocus, nPrevObject, nPrevChild, nChangeDepth)
			if !StringIsBlank (sVal) then
				SayMessage (OT_CONTROL_NAME, sVal)
			endIf
			return
		endIf

		; 6) Media Information dialog edit field -> speak preceding static text label if unnamed
		if IsInMediaInfoEdit () then
			if StringIsBlank (oFocus.Name) then
				oPrev = GetPreviousSiblingElement (oFocus)
				if oPrev && (oPrev.ControlType == UIA_TextControlTypeId || GetLegacyRole (oPrev) == VLC_MSAA_ROLE_STATICTEXT) then
					if !StringIsBlank (oPrev.Name) then
						SayMessage (OT_CONTROL_NAME, StripHtmlTags (oPrev.Name))
					endIf
				endIf
			endIf
		endIf

		; 7) Qt5 Editable Text -> initialize virtual caret tracking
		if iType == UIA_EditControlTypeId && (GetWindowClass (hwndFocus) == VLC_CLASS_MAIN || GetWindowClass (hwndFocus) == VLC_CLASS_TOOL) then
			SyncQtEditState (oFocus)
			g_sTypeBuffer = ""
		endIf

		; 8) Strip HTML tags from descriptions on focused objects
		sDesc = oFocus.HelpText
		if !StringIsBlank (sDesc) && StringContains (StringLower (sDesc), "<html") then
			sName = StripHtmlTags (oFocus.Name)
			sDesc = StripHtmlTags (sDesc)
			if !StringIsBlank (sName) then
				SayMessage (OT_CONTROL_NAME, sName)
			endIf
			if !StringIsBlank (sDesc) then
				SayMessage (OT_HELP, sDesc)
			endIf
			return
		endIf
	endIf

	FocusChangedEventEx (hwndFocus, nObject, nChild, hwndPrevFocus, nPrevObject, nPrevChild, nChangeDepth)
EndFunction

Void Function ActiveItemChangedEvent (handle curHwnd, int curObjectId, int curChildId, handle prevHwnd, int prevObjectId, int prevChildId)
	var
		object oFocus,
		object oTree,
		object oItem

	if EnsureUIA () && !UserBufferIsActive () && !IsInMenu () then
		oFocus = GetFocusedUIAElement ()
		if oFocus && (IsTrackItemType (oFocus.ControlType) || IsTrackContainerType (oFocus.ControlType)) then
			oTree = GetTrackContainerForElement (oFocus)
			if oTree then
				oItem = ResolveFocusedPlaylistItem (oTree, oFocus)
				if oItem && SpeakPlaylistTrackRow (oTree, oItem) then
					return
				endIf
			endIf
		endIf
	endIf

	ActiveItemChangedEvent (curHwnd, curObjectId, curChildId, prevHwnd, prevObjectId, prevChildId)
EndFunction

Void Function SpeakPaneStaticTexts (object oPane)
	var
		object oAll,
		object oItem,
		object oNext,
		int i,
		int iNextType

	if !oPane || !EnsureUIA () then
		return
	endIf
	oAll = oPane.FindAll (TreeScope_Descendants, FSUIACreateIntPropertyCondition (UIA_ControlTypePropertyId, UIA_TextControlTypeId))
	if !oAll then
		return
	endIf
	i = 0
	while i < oAll.Count && i < 20
		oItem = oAll (i)
		if !StringIsBlank (oItem.Name) && IsElementVisibleAndEnabled (oItem) then
			oNext = GetNextSiblingElement (oItem)
			iNextType = 0
			if oNext then
				iNextType = oNext.ControlType
			endIf
			if iNextType != UIA_EditControlTypeId
			&& iNextType != UIA_ComboBoxControlTypeId
			&& iNextType != UIA_SpinnerControlTypeId then
				SayMessage (OT_DIALOG_TEXT, StripHtmlTags (oItem.Name))
			endIf
		endIf
		i = i + 1
	endWhile
EndFunction

Void Function ValueChangedEvent (handle hwnd, int objId, int childId, int nObjType, string sObjName, string sObjValue, int bIsFocusObject)
	var
		object oFocus,
		string sVal

	; Changes in the Go to Time field are announced by the scripts
	if IsInGoToTimeField () then
		return
	endIf

	; Announce spin button value changes cleanly
	if bIsFocusObject then
		if nObjType == WT_SPINBOX then
			if !StringIsBlank (sObjValue) && sObjValue != g_sLastSpinValue then
				g_sLastSpinValue = sObjValue
				SayMessage (OT_STATUS, sObjValue)
				BrailleMessage (sObjValue)
				return
			endIf
		endIf
		oFocus = GetFocusedUIAElement ()
		if oFocus && (oFocus.ControlType == UIA_SpinnerControlTypeId || GetLegacyRole (oFocus) == VLC_MSAA_ROLE_SPINBUTTON) then
			sVal = GetElementValue (oFocus)
			if !StringIsBlank (sVal) && sVal != g_sLastSpinValue then
				g_sLastSpinValue = sVal
				SayMessage (OT_STATUS, sVal)
				BrailleMessage (sVal)
				return
			endIf
		endIf
	endIf

	ValueChangedEvent (hwnd, objId, childId, nObjType, sObjName, sObjValue, bIsFocusObject)
EndFunction

Void Function TrackQtTypedKey (string strKeyName)
	var
		object oEdit

	; Track typed characters inside Qt5 editable text controls so fake caret stays synced
	if IsInQtEditableText () then
		if StringLength (strKeyName) == 1 then
			oEdit = GetFocusedUIAElement ()
			SyncQtEditState (oEdit)
			g_iStartSelection = -1
			if IsAlphanumericChar (strKeyName) || IsPunctuationChar (strKeyName) then
				g_sTypeBuffer = g_sTypeBuffer + strKeyName
				g_iFakeCaret = g_iFakeCaret + 1
			elif strKeyName == " " then
				g_sTypeBuffer = ""
				g_iFakeCaret = g_iFakeCaret + 1
			endIf
		elif StringLower (strKeyName) == "space" then
			g_iStartSelection = -1
			g_sTypeBuffer = ""
			g_iFakeCaret = g_iFakeCaret + 1
		endIf
	endIf
EndFunction

Void Function KeyPressedEvent (int nKey, string strKeyName, int nIsBrailleKey, int nIsScriptKey)
	; Script keys that are typed into the control track it themselves
	if !nIsScriptKey then
		TrackQtTypedKey (strKeyName)
	endIf

	KeyPressedEvent (nKey, strKeyName, nIsBrailleKey, nIsScriptKey)
EndFunction

; =============================================================================
; SECTION 11: User Scripts (Playback Controls, Status, Seeking, Volume, Modes)
; =============================================================================

Script MoveToNextPlaybackControl ()
	var
		object oFocus,
		object oParent,
		object oChild1

	if UserBufferIsActive () then
		PerformScript Tab ()
		return
	endIf
	if IsInGoToTimeField () then
		GoToTab ()
		return
	endIf

	; Media Information dialog Tab fix (don't get trapped in last multiline edit)
	if IsInMediaInfoEdit () then
		oFocus = GetFocusedUIAElement ()
		if oFocus && !GetNextSiblingElement (oFocus) then
			oParent = GetParentElement (oFocus)
			if oParent then
				oChild1 = GetNthChildElement (oParent, 1)
				if oChild1 && InvokeUIAElement (oChild1) then
					return
				endIf
			endIf
		endIf
		PerformScript Tab ()
		return
	endIf

	if IsVlcMainPlaybackWindow () || IsVlcFullscreen () then
		MoveToPlaybackItem (g_iTpItemIndex + 1)
		return
	endIf

	PerformScript Tab ()
EndScript

Script MoveToPreviousPlaybackControl ()
	var
		object oFocus,
		object oPrev1,
		object oPrev2

	if UserBufferIsActive () then
		PerformScript ShiftTab ()
		return
	endIf
	if IsInGoToTimeField () then
		GoToShiftTab ()
		return
	endIf

	; Media Information dialog Shift+Tab fix
	if IsInMediaInfoEdit () then
		oFocus = GetFocusedUIAElement ()
		if oFocus && !GetNextSiblingElement (oFocus) then
			oPrev1 = GetPreviousSiblingElement (oFocus)
			if oPrev1 then
				oPrev2 = GetPreviousSiblingElement (oPrev1)
				if oPrev2 && InvokeUIAElement (oPrev2) then
					return
				endIf
			endIf
		endIf
		PerformScript ShiftTab ()
		return
	endIf

	if IsVlcMainPlaybackWindow () || IsVlcFullscreen () then
		MoveToPlaybackItem (g_iTpItemIndex - 1)
		return
	endIf

	PerformScript ShiftTab ()
EndScript

Script ActivatePlaybackControl ()
	var
		handle hMain,
		object oMain,
		collection colControls,
		int iCount,
		object oCtrl,
		int bActivated,
		int bIsLoopCtrl,
		int bIsMuteCtrl,
		int bIsStopCtrl,
		int bIsFullscreenCtrl,
		int bLoopBefore,
		int bMuteWasUnmute,
		int bStopWasActive,
		int bFsBefore,
		string sCtrlInfo

	; Go to Time dialog
	if IsInGoToTimeField () then
		GoToConfirmTime ()
		TypeCurrentScriptKey ()
		return
	endIf
	if IsGoToResetButton () then
		TypeCurrentScriptKey ()
		GoToResetPressed ()
		return
	endIf
	if UserBufferIsActive () || !IsVlcMainPlaybackWindow () then
		TypeCurrentScriptKey ()
		return
	endIf

	hMain = GetVlcMainWindowHandle ()
	if !hMain then
		TypeCurrentScriptKey ()
		return
	endIf
	oMain = GetUIAElementForHandle (hMain)
	colControls = GetCachedPlaybackControls (hMain, oMain)
	iCount = CollectionItemCount (colControls)

	if iCount == 0 || g_iTpItemIndex < 0 || g_iTpItemIndex >= iCount then
		TypeCurrentScriptKey ()
		return
	endIf

	oCtrl = colControls [IntToString (g_iTpItemIndex)]
	sCtrlInfo = StringLower (oCtrl.Name + " " + GetElementDescription (oCtrl))
	bIsLoopCtrl = (StringContains (sCtrlInfo, "loop") || StringContains (sCtrlInfo, "repeat"))
	bIsMuteCtrl = (StringContains (sCtrlInfo, "mute") > 0)
	bIsStopCtrl = (StringContains (sCtrlInfo, "stop") && !StringContains (sCtrlInfo, "loop"))
	bIsFullscreenCtrl = (StringContains (sCtrlInfo, "fullscreen") || StringContains (sCtrlInfo, "full screen"))

	if bIsLoopCtrl then
		bLoopBefore = IsElementCheckedOrPressed (oCtrl)
	endIf
	if bIsMuteCtrl then
		bMuteWasUnmute = IsMuteControlUnmuteDesc (oCtrl)
	endIf
	if bIsStopCtrl then
		bStopWasActive = (IsVlcPlaying (oMain) || HasAnyDigit (GetStatusBarTimeRaw (oMain)))
	endIf
	if bIsFullscreenCtrl then
		bFsBefore = IsVlcFullscreen ()
	endIf

	bActivated = InvokeUIAElement (oCtrl)
	if bActivated then
		if bIsLoopCtrl then
			AdvanceAndSpeakLoop (bLoopBefore, TRUE)
		elif bIsMuteCtrl then
			AdvanceAndSpeakMute (bMuteWasUnmute, TRUE)
		elif bIsStopCtrl then
			g_bIsFullscreen = FALSE
			g_bIsRecording = FALSE
			if bStopWasActive then
				SayMessage (OT_STATUS, msgStopped)
				BrailleMessage (msgStopped)
			else
				SayMessage (OT_STATUS, msgAlreadyStopped)
				BrailleMessage (msgAlreadyStopped)
			endIf
		elif bIsFullscreenCtrl then
			g_bFullscreenBefore = bFsBefore
			if g_iFullscreenTimer then
				UnscheduleFunction (g_iFullscreenTimer)
			endIf
			g_iFullscreenTimer = ScheduleFunction ("CheckFullscreenAfterToggle", VLC_DELAY_SHORT)
		else
			Delay (VLC_DELAY_SHORT)
			if oCtrl.ControlType == UIA_CheckBoxControlTypeId
			|| GetLegacyRole (oCtrl) == VLC_MSAA_ROLE_CHECKBUTTON
			|| oCtrl.GetTogglePattern () then
				if IsElementChecked (oCtrl) then
					SayMessage (OT_STATUS, msgChecked)
					BrailleMessage (msgChecked)
				else
					SayMessage (OT_STATUS, msgUnchecked)
					BrailleMessage (msgUnchecked)
				endIf
			elif (GetLegacyState (oCtrl) & VLC_MSAA_STATE_PRESSED) then
				SayMessage (OT_STATUS, msgPressed)
				BrailleMessage (msgPressed)
			endIf
		endIf
	else
		Beep ()
	endIf

	FocusVisibleDialog (oMain)
EndScript

Script ControlPaneToForeground ()
	var
		handle hMain

	if UserBufferIsActive () then
		return
	endIf
	hMain = GetVlcMainWindowHandle ()
	if hMain then
		InvalidateControlsCache ()
		SetFocus (hMain)
		MoveToPlaybackItem (g_iTpItemIndex)
		Beep ()
	else
		Beep ()
		SayMessage (OT_ERROR, msgNotInMainWindow)
	endIf
EndScript

Script ReadStatusBar ()
	var
		handle hMain,
		object oMain,
		string sTitle,
		string sRawTime,
		string sElapsed,
		string sTotal,
		string sMsg,
		string sCheckedList,
		string sItemDesc,
		collection colControls,
		int iCount,
		int i,
		object oCtrl

	; When pressing single key "I" outside main playback window (e.g. in an edit box),
	; let the keystroke pass through normally!
	if StringLower (GetCurrentScriptKeyName ()) == "i" && !IsVlcMainPlaybackWindow () then
		TypeCurrentScriptKey ()
		return
	endIf

	hMain = GetVlcMainWindowHandle ()
	if !hMain then
		SayMessage (OT_ERROR, msgNotInMainWindow)
		return
	endIf
	oMain = GetUIAElementForHandle (hMain)

	sTitle = GetStatusBarTitle (oMain)
	if StringIsBlank (sTitle) then
		SayMessage (OT_STATUS, msgEmpty)
		BrailleMessage (msgEmpty)
		return
	endIf

	sMsg = sTitle

	sRawTime = GetStatusBarTimeRaw (oMain)
	if !StringIsBlank (sRawTime) && StringContains (sRawTime, "/") then
		sElapsed = ComposeTime (StringSegment (sRawTime, "/", 1))
		sTotal = ComposeTime (StringSegment (sRawTime, "/", 2))
		if !StringIsBlank (sElapsed) || !StringIsBlank (sTotal) then
			sMsg = sMsg + "; " + FormatString (msgTimeOfTime, sElapsed, sTotal)
		endIf
	endIf

	if IsVlcPlaying (oMain) then
		sMsg = sMsg + "; " + msgPlaying
	endIf

	; Collect checked checkboxes directly from the playback toolbar (fast targeted query)
	sCheckedList = ""
	oCtrl = GetControlsToolbar (oMain)
	if oCtrl then
		oMain = oCtrl
		colControls = new collection
		; Reuse oCtrl as toolbar; query only CheckBox descendants (2-4 elements)
		oCtrl = oMain.FindAll (TreeScope_Descendants, FSUIACreateIntPropertyCondition (UIA_ControlTypePropertyId, UIA_CheckBoxControlTypeId))
		if oCtrl then
			iCount = oCtrl.Count
			i = 0
			while i < iCount
				if IsElementChecked (oCtrl (i)) then
					sItemDesc = GetElementDescription (oCtrl (i))
					if StringIsBlank (sItemDesc) then
						sItemDesc = StripHtmlTags (oCtrl (i).Name)
					endIf
					if !StringIsBlank (sItemDesc) then
						if StringLower (CleanMenuItemName (sItemDesc)) == StringLower (msgRecordKeyword)
						|| StringLower (CleanMenuItemName (sItemDesc)) == "record" then
							g_bIsRecording = TRUE
						else
							if !StringIsBlank (sCheckedList) then
								sCheckedList = sCheckedList + ", "
							endIf
							if (StringContains (StringLower (sItemDesc), "loop") || StringContains (StringLower (sItemDesc), "repeat"))
							&& (g_iLoopMode == VLC_LOOP_ALL || g_iLoopMode == VLC_LOOP_ONE) then
								sCheckedList = sCheckedList + GetLoopModeLabel (g_iLoopMode)
							else
								sCheckedList = sCheckedList + sItemDesc + " " + msgChecked
							endIf
						endIf
					endIf
				endIf
				i = i + 1
			endWhile
		endIf
		if !g_bIsMuted then
			oCtrl = oMain.FindFirst (TreeScope_Descendants, FSUIACreateIntPropertyCondition (UIA_ControlTypePropertyId, UIA_ImageControlTypeId))
			if IsMuteControlUnmuteDesc (oCtrl) then
				g_bIsMuted = TRUE
			endIf
		endIf
	endIf

	if g_bIsRecording then
		sMsg = sMsg + "; " + msgRecording
	endIf

	if g_bIsMuted then
		sMsg = sMsg + "; " + msgMuted
	endIf

	if !StringIsBlank (sCheckedList) then
		sMsg = sMsg + "; " + sCheckedList
	endIf

	SayMessage (OT_STATUS, sMsg)
	BrailleMessage (sMsg)
EndScript

Script ToggleRepeat ()
	var
		handle hMain,
		object oMain,
		int iCheckState,
		int bHasBefore,
		int bBeforeChecked

	if !IsVlcFullscreen () && !IsVlcMainPlaybackWindow () then
		TypeCurrentScriptKey ()
		return
	endIf

	bHasBefore = FALSE
	bBeforeChecked = FALSE
	hMain = GetVlcMainWindowHandle ()
	if hMain then
		oMain = GetUIAElementForHandle (hMain)
		iCheckState = GetModeButtonCheckState (oMain, VLC_CHECK_REPEAT)
		if iCheckState >= 0 then
			bBeforeChecked = (iCheckState == 1)
			bHasBefore = TRUE
		endIf
	endIf

	TypeCurrentScriptKey ()
	AdvanceAndSpeakLoop (bBeforeChecked, bHasBefore)
EndScript

Script VlcTimeLayer ()
	if !IsVlcFullscreen () && !IsVlcMainPlaybackWindow () then
		TypeCurrentScriptKey ()
		return
	endIf
	if IsTimeLayerActive () then
		g_iTimeLayerUntilTick = 0
		SayTimePart ("total")
		return
	endIf
	g_iTimeLayerUntilTick = GetTickCount () + 3000
	SayMessage (OT_STATUS, msgTimeLayerStarted)
EndScript

Script VlcElapsedTime ()
	if !IsVlcFullscreen () && !IsVlcMainPlaybackWindow () then
		TypeCurrentScriptKey ()
		return
	endIf
	if IsTimeLayerActive () then
		g_iTimeLayerUntilTick = 0
		SayTimePart ("elapsed")
		return
	endIf
	TypeCurrentScriptKey ()
EndScript

Script ToggleShuffle ()
	var
		handle hMain,
		object oMain,
		int iNow,
		int bRapid,
		int iCheckState,
		int bNextState,
		string sMsg

	if !IsVlcFullscreen () && !IsVlcMainPlaybackWindow () then
		TypeCurrentScriptKey ()
		return
	endIf

	if IsTimeLayerActive () then
		g_iTimeLayerUntilTick = 0
		SayTimePart ("remaining")
		return
	endIf

	iNow = GetTickCount ()
	bRapid = (g_iLastShuffleTick > 0 && (iNow - g_iLastShuffleTick) >= 0 && (iNow - g_iLastShuffleTick) < 300)
	hMain = GetVlcMainWindowHandle ()
	if hMain && !bRapid then
		oMain = GetUIAElementForHandle (hMain)
		iCheckState = GetModeButtonCheckState (oMain, VLC_CHECK_SHUFFLE)
		if iCheckState >= 0 then
			bNextState = (iCheckState == 0)
		else
			bNextState = !g_bLastShuffleState
		endIf
	else
		bNextState = !g_bLastShuffleState
	endIf

	TypeCurrentScriptKey ()
	g_iLastShuffleTick = GetTickCount ()
	g_bLastShuffleState = bNextState
	if bNextState then
		sMsg = msgShuffleMode + " " + msgChecked
	else
		sMsg = msgShuffleMode + " " + msgUnchecked
	endIf
	SayMessage (OT_STATUS, sMsg)
	BrailleMessage (sMsg)
EndScript

Script ToggleMute ()
	var
		handle hMain,
		object oMain,
		object oMute,
		int bHasCtrl,
		int bWasUnmute

	if !IsVlcFullscreen () && !IsVlcMainPlaybackWindow () then
		TypeCurrentScriptKey ()
		return
	endIf

	bHasCtrl = FALSE
	bWasUnmute = FALSE
	hMain = GetVlcMainWindowHandle ()
	if hMain then
		oMain = GetUIAElementForHandle (hMain)
		oMute = GetMuteButton (oMain)
		if oMute then
			bWasUnmute = IsMuteControlUnmuteDesc (oMute)
			bHasCtrl = TRUE
		endIf
	endIf

	TypeCurrentScriptKey ()
	AdvanceAndSpeakMute (bWasUnmute, bHasCtrl)
EndScript

Script StopPlayback ()
	var
		handle hMain,
		object oMain,
		int bWasFs,
		int bHasActive

	bWasFs = IsVlcFullscreen ()
	if !bWasFs && !IsVlcMainPlaybackWindow () then
		TypeCurrentScriptKey ()
		return
	endIf

	bHasActive = bWasFs
	if !bHasActive then
		hMain = GetVlcMainWindowHandle ()
		if hMain then
			oMain = GetUIAElementForHandle (hMain)
			if IsVlcPlaying (oMain) || HasAnyDigit (GetStatusBarTimeRaw (oMain)) then
				bHasActive = TRUE
			endIf
		endIf
	endIf

	TypeCurrentScriptKey ()
	g_bIsFullscreen = FALSE
	g_bIsRecording = FALSE
	if bHasActive then
		SayMessage (OT_STATUS, msgStopped)
		BrailleMessage (msgStopped)
	else
		SayMessage (OT_STATUS, msgAlreadyStopped)
		BrailleMessage (msgAlreadyStopped)
	endIf
EndScript

Script ToggleFullscreen ()
	var
		handle hMain,
		object oMain,
		int bWasFs,
		string sKey

	bWasFs = IsVlcFullscreen ()
	if !bWasFs && !IsVlcMainPlaybackWindow () then
		TypeCurrentScriptKey ()
		return
	endIf

	sKey = StringLower (GetCurrentScriptKeyName ())
	; Fast-path: pressing F (not F11) when no media is loaded can never enter video fullscreen
	if !bWasFs && sKey == "f" then
		hMain = GetVlcMainWindowHandle ()
		if hMain then
			oMain = GetUIAElementForHandle (hMain)
			if StringIsBlank (GetStatusBarTitle (oMain)) then
				TypeCurrentScriptKey ()
				g_bIsFullscreen = FALSE
				SayMessage (OT_STATUS, msgFullScreenUnavailable)
				BrailleMessage (msgFullScreenUnavailable)
				return
			endIf
		endIf
	endIf

	g_bFullscreenBefore = bWasFs
	TypeCurrentScriptKey ()
	if g_iFullscreenTimer then
		UnscheduleFunction (g_iFullscreenTimer)
	endIf
	g_iFullscreenTimer = ScheduleFunction ("CheckFullscreenAfterToggle", VLC_DELAY_SHORT)
EndScript

Script ToggleRecord ()
	if UserBufferIsActive () || IsInQtEditableText () then
		TypeCurrentScriptKey ()
		return
	endIf

	TypeCurrentScriptKey ()
	g_bIsRecording = !g_bIsRecording
	if g_bIsRecording then
		SayMessage (OT_STATUS, msgRecordingStarted)
		BrailleMessage (msgRecordingStarted)
	else
		SayMessage (OT_STATUS, msgRecordingStopped)
		BrailleMessage (msgRecordingStopped)
	endIf
EndScript

Void Function ReportNormalSpeedDelayed ()
	var
		handle hMain,
		object oMain,
		string sSpeed

	g_iSpeedTimer = 0
	sSpeed = ""
	hMain = GetVlcMainWindowHandle ()
	if hMain then
		oMain = GetUIAElementForHandle (hMain)
		sSpeed = GetStatusBarSpeed (oMain)
	endIf
	if StringIsBlank (sSpeed) then
		sSpeed = "1.00x"
	endIf
	g_sLastSpeed = StringLower (sSpeed)
	SayFormattedMessage (OT_STATUS, msgNormalSpeed, sSpeed)
	BrailleMessage (FormatString (msgNormalSpeed, sSpeed))
EndFunction

Script VlcNormalSpeed ()
	TypeCurrentScriptKey ()
	if IsVlcMainPlaybackWindow () then
		g_sLastSpeed = "1.00x"
		if g_iSpeedTimer then
			UnscheduleFunction (g_iSpeedTimer)
			g_iSpeedTimer = 0
		endIf
		SayFormattedMessage (OT_STATUS, msgNormalSpeed, "1.00x")
		BrailleMessage (FormatString (msgNormalSpeed, "1.00x"))
	endIf
EndScript

Script VlcSpeedKey ()
	TypeCurrentScriptKey ()
	if IsVlcMainPlaybackWindow () then
		if g_iSpeedTimer then
			UnscheduleFunction (g_iSpeedTimer)
		endIf
		g_iSpeedTimer = ScheduleFunction ("CheckSpeedChangeDelayed", VLC_DELAY_SHORT)
	endIf
EndScript

Script VlcSeekBackOrForward ()
	TypeCurrentScriptKey ()
	if g_bReportTimeAndVolume && IsVlcMainPlaybackWindow () then
		if g_iSeekTimer then
			UnscheduleFunction (g_iSeekTimer)
		endIf
		g_iSeekTimer = ScheduleFunction ("SayElapsedTimeNow", VLC_DELAY_SHORT)
	endIf
EndScript

Script VlcVolumeKey ()
	var
		string sKey

	if IsInGoToTimeField () then
		if StringContains (StringLower (GetCurrentScriptKeyName ()), "down") then
			GoToChangeValue (-1)
		else
			GoToChangeValue (1)
		endIf
		; Control is still held, so repeat the time once it is released
		if g_iGoToTimer then
			UnscheduleFunction (g_iGoToTimer)
		endIf
		g_iGoToTimer = ScheduleFunction ("GoToConfirmTimeDelayed", VLC_DELAY_SHORT)
		return
	endIf
	if !UserBufferIsActive () && !IsInMenu () && !IsInQtEditableText () then
		sKey = StringLower (GetCurrentScriptKeyName ())
		if StringContains (sKey, "down") then
			if MovePlaylistFocusStep (TRUE) then
				return
			endIf
		elif StringContains (sKey, "up") then
			if MovePlaylistFocusStep (FALSE) then
				return
			endIf
		endIf
	endIf

	TypeCurrentScriptKey ()
	if g_bReportTimeAndVolume && !UserBufferIsActive () && !IsInMenu () && !IsInQtEditableText () && GetVlcMainWindowHandle () then
		if g_iVolumeTimer then
			UnscheduleFunction (g_iVolumeTimer)
		endIf
		g_iVolumeTimer = ScheduleFunction ("SayVolumeNow", VLC_DELAY_SHORT)
	endIf
EndScript

Script VlcPlaylistToggleSelect ()
	var
		object oFocus,
		object oTree,
		collection colRows,
		int iIdx,
		int iCount,
		string sTitle,
		string sMsg

	if UserBufferIsActive () || IsInMenu () || IsInQtEditableText () then
		TypeCurrentScriptKey ()
		return
	endIf

	oFocus = GetFocusedUIAElement ()
	if IsInSourcesSidebar (oFocus) then
		SayMessage (OT_STATUS, msgPlMoveToTracksSelect)
		return
	endIf
	oTree = GetTrackContainerForElement (oFocus)
	if !oTree then
		if g_bAnchoredPlaylist then
			SayMessage (OT_STATUS, msgPlFocusTracksFirst)
			return
		endIf
		TypeCurrentScriptKey ()
		return
	endIf
	oFocus = ResolveFocusedPlaylistItem (oTree, oFocus)

	colRows = GetPlaylistRows (oTree, oFocus)
	iIdx = GetPlaylistRowIndex (colRows, oFocus)
	if iIdx < 0 || iIdx >= CollectionItemCount (colRows) then
		SayMessage (OT_STATUS, msgPlNoTrackFocused)
		return
	endIf

	sTitle = GetSignatureTitle (GetPlaylistRowSignature (colRows [IntToString (iIdx)]))
	if IsRowInIndexList (g_sPlSelectedRows, iIdx) then
		g_sPlSelectedRows = RemoveRowFromIndexList (g_sPlSelectedRows, iIdx)
		iCount = CountIndexList (g_sPlSelectedRows)
		if iCount > 1 then
			sMsg = FormatString (msgPlUnselectedManyLeft, sTitle, IntToString (iCount))
		elif iCount == 1 then
			sMsg = FormatString (msgPlUnselectedOneLeft, sTitle)
		else
			sMsg = FormatString (msgPlUnselected, sTitle)
		endIf
	else
		g_sPlSelectedRows = AddRowToIndexList (g_sPlSelectedRows, iIdx)
		g_iPlSelectionAnchor = iIdx
		iCount = CountIndexList (g_sPlSelectedRows)
		if iCount > 1 then
			sMsg = FormatString (msgPlSelectedMany, sTitle, IntToString (iCount))
		else
			sMsg = FormatString (msgPlSelectedOne, sTitle)
		endIf
	endIf
	SayMessage (OT_STATUS, sMsg)
	BrailleMessage (sMsg)
EndScript

Void Function ExtendPlaylistSelection (int bDown)
	var
		object oFocus,
		object oTree,
		collection colRows,
		int iCount,
		int iIdx,
		int iNext,
		object oTarget,
		object oScroll,
		string sTitle,
		string sMsg

	oFocus = GetFocusedUIAElement ()
	oTree = GetTrackContainerForElement (oFocus)
	if !oTree then
		TypeCurrentScriptKey ()
		return
	endIf
	oFocus = ResolveFocusedPlaylistItem (oTree, oFocus)

	colRows = GetPlaylistRows (oTree, oFocus)
	iCount = CollectionItemCount (colRows)
	if iCount == 0 then
		return
	endIf
	iIdx = GetPlaylistRowIndex (colRows, oFocus)
	if iIdx >= 0 then
		if g_iPlSelectionAnchor < 0 then
			g_iPlSelectionAnchor = iIdx
		endIf
		g_sPlSelectedRows = AddRowToIndexList (g_sPlSelectedRows, iIdx)
	endIf

	if bDown then
		iNext = iIdx + 1
	else
		iNext = iIdx - 1
	endIf
	if iNext < 0 || iNext >= iCount then
		Beep ()
		return
	endIf

	g_sPlSelectedRows = AddRowToIndexList (g_sPlSelectedRows, iNext)
	oTarget = colRows [IntToString (iNext)]
	FocusPlaylistRow (oTarget)
	sTitle = GetSignatureTitle (GetPlaylistRowSignature (oTarget))
	sMsg = FormatString (msgPlSelectedMany, sTitle, IntToString (CountIndexList (g_sPlSelectedRows)))
	SayMessage (OT_STATUS, sMsg)
	BrailleMessage (sMsg)
EndFunction

Script VlcPlaylistSelectUp ()
	if UserBufferIsActive () || IsInMenu () || IsInQtEditableText () then
		TypeCurrentScriptKey ()
		return
	endIf
	ExtendPlaylistSelection (FALSE)
EndScript

Script VlcPlaylistSelectDown ()
	if UserBufferIsActive () || IsInMenu () || IsInQtEditableText () then
		TypeCurrentScriptKey ()
		return
	endIf
	ExtendPlaylistSelection (TRUE)
EndScript

Script VlcPlaylistSelectAll ()
	var
		object oFocus,
		object oTree,
		collection colRows,
		int iCount,
		int i,
		string sMsg

	if UserBufferIsActive () || IsInMenu () || IsInQtEditableText () then
		TypeCurrentScriptKey ()
		return
	endIf

	oFocus = GetFocusedUIAElement ()
	oTree = GetTrackContainerForElement (oFocus)
	if !oTree then
		TypeCurrentScriptKey ()
		return
	endIf

	colRows = GetPlaylistRows (oTree, oFocus)
	iCount = CollectionItemCount (colRows)
	if iCount == 0 then
		SayMessage (OT_STATUS, msgPlEmpty)
		return
	endIf

	g_sPlSelectedRows = ""
	i = 0
	while i < iCount
		g_sPlSelectedRows = AddRowToIndexList (g_sPlSelectedRows, i)
		i = i + 1
	endWhile
	g_iPlSelectionAnchor = 0
	sMsg = FormatString (msgPlSelectedAll, IntToString (iCount))
	SayMessage (OT_STATUS, sMsg)
	BrailleMessage (sMsg)
EndScript

Script VlcPlaylistCut ()
	if UserBufferIsActive () || IsInMenu () || IsInQtEditableText () then
		TypeCurrentScriptKey ()
		return
	endIf
	if !TryCutPlaylistTracks (TRUE) then
		TypeCurrentScriptKey ()
	endIf
EndScript

Void Function SchedulePlaylistPaste (int bPlaceAfter, int bExplicitKey)
	var
		object oFocus,
		object oTree

	if UserBufferIsActive () || IsInMenu () || IsInQtEditableText () then
		TypeCurrentScriptKey ()
		return
	endIf

	oFocus = GetFocusedUIAElement ()
	if IsInSourcesSidebar (oFocus) then
		if bExplicitKey || g_iPlCutCount > 0 then
			SayMessage (OT_STATUS, msgPlMoveToTracksPaste)
			return
		endIf
		TypeCurrentScriptKey ()
		return
	endIf

	oTree = GetTrackContainerForElement (oFocus)
	if !oTree then
		if bExplicitKey && g_bAnchoredPlaylist then
			SayMessage (OT_STATUS, msgPlFocusTracksFirst)
			return
		endIf
		TypeCurrentScriptKey ()
		return
	endIf

	if g_iPlCutCount <= 0 then
		if bExplicitKey then
			SayMessage (OT_STATUS, msgPlNothingCut)
			return
		endIf
		; Plain Ctrl+V with no tracks cut -> pass through to VLC's Open URL shortcut!
		TypeCurrentScriptKey ()
		return
	endIf

	g_bPlPasteAfter = bPlaceAfter
	if g_iPlPasteTimer then
		UnscheduleFunction (g_iPlPasteTimer)
	endIf
	; Brief 300ms delay lets user lift fingers from Ctrl+Shift+V / Ctrl+Alt+V before mouse drag starts
	g_iPlPasteTimer = ScheduleFunction ("ExecutePlaylistPasteDelayed", 3)
EndFunction

Script VlcPlaylistPasteSmart ()
	SchedulePlaylistPaste (FALSE, FALSE)
EndScript

Script VlcPlaylistPasteBefore ()
	SchedulePlaylistPaste (FALSE, TRUE)
EndScript

Script VlcPlaylistPasteAfter ()
	SchedulePlaylistPaste (TRUE, TRUE)
EndScript

Script TogglePlaylist ()
	if UserBufferIsActive () || IsInMenu () || IsInQtEditableText () then
		TypeCurrentScriptKey ()
		return
	endIf

	TypeCurrentScriptKey ()
	if g_iPlaylistTimer then
		UnscheduleFunction (g_iPlaylistTimer)
	endIf
	g_iPlaylistTimer = ScheduleFunction ("ReportPlaylistToggleDelayed", VLC_DELAY_STATE)
EndScript

Script PushToFront ()
	var
		handle hMain,
		object oMain,
		object oTarget

	if UserBufferIsActive () then
		TypeCurrentScriptKey ()
		return
	endIf

	hMain = GetVlcMainWindowHandle ()
	if !hMain then
		TypeCurrentScriptKey ()
		return
	endIf
	oMain = GetUIAElementForHandle (hMain)

	if FocusVisibleDialog (oMain) then
		return
	endIf

	oTarget = GetAnchoredPlaylistTarget (oMain)
	if oTarget then
		ClickUIAElement (oTarget, FALSE)
		oTarget.SetFocus ()
		return
	endIf

	SayMessage (OT_STATUS, msgNoDialogOrPlaylist)
EndScript

Script LeaveMenu ()
	var
		handle hMain,
		object oMain,
		object oFocus,
		object oParent,
		object oGrandParent,
		object oGreatGrand,
		int iState,
		int bWasFs

	if UserBufferIsActive () then
		UserBufferDeactivate ()
		return
	endIf

	if IsTimeLayerActive () then
		g_iTimeLayerUntilTick = 0
		return
	endIf

	if g_iPlCutCount > 0 then
		g_sPlCutRows = ""
		g_colPlCutSigs = new collection
		g_colPlCutIdx = new collection
		g_iPlCutCount = 0
		SayMessage (OT_STATUS, msgPlCutCancelled)
		BrailleMessage (msgPlCutCancelled)
		return
	endIf

	if CountIndexList (g_sPlSelectedRows) > 0 && GetTrackContainerForElement (GetFocusedUIAElement ()) then
		g_sPlSelectedRows = ""
		g_iPlSelectionAnchor = -1
		SayMessage (OT_STATUS, msgPlSelectionCleared)
		BrailleMessage (msgPlSelectionCleared)
		return
	endIf

	bWasFs = IsVlcFullscreen ()
	TypeCurrentScriptKey ()
	if bWasFs then
		if g_iFullscreenTimer then
			UnscheduleFunction (g_iFullscreenTimer)
		endIf
		g_iFullscreenTimer = ScheduleFunction ("CheckFullscreenAfterEscape", VLC_DELAY_SHORT)
		return
	endIf
	Delay (VLC_DELAY_SHORT)

	hMain = GetVlcMainWindowHandle ()
	if !hMain then
		return
	endIf
	oMain = GetUIAElementForHandle (hMain)
	oFocus = GetFocusedUIAElement ()
	if !oFocus then
		return
	endIf

	iState = GetLegacyState (oFocus)
	; A menu item from VLC main window that released visual focus but kept MSAA focus
	if (oFocus.ControlType == UIA_MenuItemControlTypeId || GetLegacyRole (oFocus) == VLC_MSAA_ROLE_MENUITEM)
	&& !(iState & VLC_MSAA_STATE_FOCUSED) then
		oParent = GetParentElement (oFocus)
		if oParent then
			oGrandParent = GetParentElement (oParent)
			if oGrandParent then
				oGreatGrand = GetParentElement (oGrandParent)
			endIf
		endIf

		if oParent && (oParent.ControlType == UIA_MenuControlTypeId || GetLegacyRole (oParent) == VLC_MSAA_ROLE_MENUPOPUP)
		&& oGrandParent && (oGrandParent.ControlType == UIA_MenuItemControlTypeId || GetLegacyRole (oGrandParent) == VLC_MSAA_ROLE_MENUITEM)
		&& (!oGreatGrand || oGreatGrand.ControlType != UIA_MenuBarControlTypeId) then
			oGrandParent.SetFocus ()
			if !StringIsBlank (oGrandParent.Name) then
				SayMessage (OT_CONTROL_NAME, CleanMenuItemName (oGrandParent.Name))
			endIf
		else
			SetFocus (hMain)
			MoveToPlaybackItem (g_iTpItemIndex)
		endIf
	endIf
EndScript

Script ToggleVerbosity ()
	if g_bReportTimeAndVolume then
		g_bReportTimeAndVolume = FALSE
		IniWriteInteger (VLC_CONFIG_SECTION, VLC_KEY_REPORT_TIME_VOL, FALSE, VLC_CONFIG_FILE)
		SayMessage (OT_STATUS, msgVerbosityOff)
		BrailleMessage (msgVerbosityOff)
	else
		g_bReportTimeAndVolume = TRUE
		IniWriteInteger (VLC_CONFIG_SECTION, VLC_KEY_REPORT_TIME_VOL, TRUE, VLC_CONFIG_FILE)
		SayMessage (OT_STATUS, msgVerbosityOn)
		BrailleMessage (msgVerbosityOn)
	endIf
EndScript

; =============================================================================
; SECTION 12: Context-Aware Arrow, Editing & Selection Scripts
; (Handles Main Window Seek/Volume, Playlist Items, Qt5 Edit Boxes, & Default)
; =============================================================================

Script VlcUpArrow ()
	if UserBufferIsActive () then
		PerformScript SayPriorLine ()
		return
	endIf
	if IsInGoToTimeField () then
		GoToChangeValue (1)
		return
	endIf
	if IsInPlaylistItem () then
		SelectPlaylistSibling (FALSE)
		return
	endIf
	if IsVlcMainPlaybackWindow () then
		TypeCurrentScriptKey ()
		if g_bReportTimeAndVolume then
			if g_iVolumeTimer then
				UnscheduleFunction (g_iVolumeTimer)
			endIf
			g_iVolumeTimer = ScheduleFunction ("SayVolumeNow", VLC_DELAY_SHORT)
		endIf
		return
	endIf
	PerformScript SayPriorLine ()
EndScript

Script VlcDownArrow ()
	if UserBufferIsActive () then
		PerformScript SayNextLine ()
		return
	endIf
	if IsInGoToTimeField () then
		GoToChangeValue (-1)
		return
	endIf
	if IsInPlaylistItem () then
		SelectPlaylistSibling (TRUE)
		return
	endIf
	if IsVlcMainPlaybackWindow () then
		TypeCurrentScriptKey ()
		if g_bReportTimeAndVolume then
			if g_iVolumeTimer then
				UnscheduleFunction (g_iVolumeTimer)
			endIf
			g_iVolumeTimer = ScheduleFunction ("SayVolumeNow", VLC_DELAY_SHORT)
		endIf
		return
	endIf
	PerformScript SayNextLine ()
EndScript

Script VlcRightArrow ()
	var
		object oEdit,
		string sVal

	if UserBufferIsActive () then
		PerformScript SayNextCharacter ()
		return
	endIf
	if IsInGoToTimeField () then
		GoToSelectPart (g_iGoToPart + 1)
		return
	endIf
	if IsInQtEditableText () then
		oEdit = GetFocusedUIAElement ()
		SyncQtEditState (oEdit)
		g_sTypeBuffer = ""
		g_iStartSelection = -1
		TypeCurrentScriptKey ()
		sVal = GetElementValue (oEdit)
		if !StringIsBlank (sVal) then
			if g_iFakeCaret < StringLength (sVal) then
				g_iFakeCaret = g_iFakeCaret + 1
			endIf
			QtSpeakCharAt (sVal, g_iFakeCaret)
			UpdateQtEditBraille (sVal)
		endIf
		return
	endIf
	if IsVlcMainPlaybackWindow () then
		PerformScript VlcSeekBackOrForward ()
		return
	endIf
	PerformScript SayNextCharacter ()
EndScript

Script VlcLeftArrow ()
	var
		object oEdit,
		string sVal

	if UserBufferIsActive () then
		PerformScript SayPriorCharacter ()
		return
	endIf
	if IsInGoToTimeField () then
		GoToSelectPart (g_iGoToPart - 1)
		return
	endIf
	if IsInQtEditableText () then
		oEdit = GetFocusedUIAElement ()
		SyncQtEditState (oEdit)
		g_sTypeBuffer = ""
		g_iStartSelection = -1
		TypeCurrentScriptKey ()
		sVal = GetElementValue (oEdit)
		if !StringIsBlank (sVal) then
			if g_iFakeCaret > 0 then
				g_iFakeCaret = g_iFakeCaret - 1
			endIf
			QtSpeakCharAt (sVal, g_iFakeCaret)
			UpdateQtEditBraille (sVal)
		endIf
		return
	endIf
	if IsVlcMainPlaybackWindow () then
		PerformScript VlcSeekBackOrForward ()
		return
	endIf
	PerformScript SayPriorCharacter ()
EndScript

Script VlcShiftRightArrow ()
	var
		object oEdit,
		string sVal,
		int iBefore,
		int iAfter

	if UserBufferIsActive () then
		PerformScript SelectNextCharacter ()
		return
	endIf
	if IsInQtEditableText () then
		oEdit = GetFocusedUIAElement ()
		SyncQtEditState (oEdit)
		g_sTypeBuffer = ""
		if g_iStartSelection < 0 then
			g_iStartSelection = g_iFakeCaret
		endIf
		iBefore = AbsDiff (g_iStartSelection, g_iFakeCaret)
		TypeCurrentScriptKey ()
		sVal = GetElementValue (oEdit)
		if !StringIsBlank (sVal) then
			if g_iFakeCaret < StringLength (sVal) then
				g_iFakeCaret = g_iFakeCaret + 1
			endIf
			QtSpeakCharAt (sVal, g_iFakeCaret - 1)
			iAfter = AbsDiff (g_iStartSelection, g_iFakeCaret)
			if iAfter > iBefore then
				SayMessage (OT_STATUS, msgSelected)
			elif g_iFakeCaret < StringLength (sVal) then
				SayMessage (OT_STATUS, msgDeselected)
			endIf
			UpdateQtEditBraille (sVal)
		endIf
		return
	endIf
	if IsVlcMainPlaybackWindow () then
		PerformScript VlcSeekBackOrForward ()
		return
	endIf
	PerformScript SelectNextCharacter ()
EndScript

Script VlcShiftLeftArrow ()
	var
		object oEdit,
		string sVal,
		int iBefore,
		int iAfter

	if UserBufferIsActive () then
		PerformScript SelectPriorCharacter ()
		return
	endIf
	if IsInQtEditableText () then
		oEdit = GetFocusedUIAElement ()
		SyncQtEditState (oEdit)
		g_sTypeBuffer = ""
		if g_iStartSelection < 0 then
			g_iStartSelection = g_iFakeCaret
		endIf
		iBefore = AbsDiff (g_iStartSelection, g_iFakeCaret)
		TypeCurrentScriptKey ()
		sVal = GetElementValue (oEdit)
		if !StringIsBlank (sVal) then
			if g_iFakeCaret > 0 then
				g_iFakeCaret = g_iFakeCaret - 1
			endIf
			QtSpeakCharAt (sVal, g_iFakeCaret)
			iAfter = AbsDiff (g_iStartSelection, g_iFakeCaret)
			if iAfter > iBefore then
				SayMessage (OT_STATUS, msgSelected)
			elif g_iFakeCaret > 0 then
				SayMessage (OT_STATUS, msgDeselected)
			endIf
			UpdateQtEditBraille (sVal)
		endIf
		return
	endIf
	if IsVlcMainPlaybackWindow () then
		PerformScript VlcSeekBackOrForward ()
		return
	endIf
	PerformScript SelectPriorCharacter ()
EndScript

Script VlcControlRightArrow ()
	var
		object oEdit,
		string sVal

	if UserBufferIsActive () then
		PerformScript SayNextWord ()
		return
	endIf
	if IsInGoToTimeField () then
		GoToSelectPart (g_iGoToPart + 1)
		return
	endIf
	if IsInQtEditableText () then
		oEdit = GetFocusedUIAElement ()
		SyncQtEditState (oEdit)
		g_sTypeBuffer = ""
		g_iStartSelection = -1
		TypeCurrentScriptKey ()
		sVal = GetElementValue (oEdit)
		QtMoveNextWord (sVal, FALSE)
		UpdateQtEditBraille (sVal)
		return
	endIf
	if IsVlcMainPlaybackWindow () then
		PerformScript VlcSeekBackOrForward ()
		return
	endIf
	PerformScript SayNextWord ()
EndScript

Script VlcControlLeftArrow ()
	var
		object oEdit,
		string sVal

	if UserBufferIsActive () then
		PerformScript SayPriorWord ()
		return
	endIf
	if IsInGoToTimeField () then
		GoToSelectPart (g_iGoToPart - 1)
		return
	endIf
	if IsInQtEditableText () then
		oEdit = GetFocusedUIAElement ()
		SyncQtEditState (oEdit)
		g_sTypeBuffer = ""
		g_iStartSelection = -1
		TypeCurrentScriptKey ()
		sVal = GetElementValue (oEdit)
		QtMovePreviousWord (sVal, FALSE)
		UpdateQtEditBraille (sVal)
		return
	endIf
	if IsVlcMainPlaybackWindow () then
		PerformScript VlcSeekBackOrForward ()
		return
	endIf
	PerformScript SayPriorWord ()
EndScript

Script VlcSelectNextWord ()
	var
		object oEdit,
		string sVal,
		int iBefore,
		int iAfter

	if UserBufferIsActive () || !IsInQtEditableText () then
		PerformScript SelectNextWord ()
		return
	endIf
	oEdit = GetFocusedUIAElement ()
	SyncQtEditState (oEdit)
	g_sTypeBuffer = ""
	if g_iStartSelection < 0 then
		g_iStartSelection = g_iFakeCaret
	endIf
	iBefore = AbsDiff (g_iStartSelection, g_iFakeCaret)
	TypeCurrentScriptKey ()
	sVal = GetElementValue (oEdit)
	QtMoveNextWord (sVal, TRUE)
	iAfter = AbsDiff (g_iStartSelection, g_iFakeCaret)
	if iAfter > iBefore then
		SayMessage (OT_STATUS, msgSelected)
	elif g_iFakeCaret < StringLength (sVal) then
		SayMessage (OT_STATUS, msgDeselected)
	endIf
	UpdateQtEditBraille (sVal)
EndScript

Script VlcSelectPreviousWord ()
	var
		object oEdit,
		string sVal,
		int iBefore,
		int iAfter

	if UserBufferIsActive () || !IsInQtEditableText () then
		PerformScript SelectPriorWord ()
		return
	endIf
	oEdit = GetFocusedUIAElement ()
	SyncQtEditState (oEdit)
	g_sTypeBuffer = ""
	if g_iStartSelection < 0 then
		g_iStartSelection = g_iFakeCaret
	endIf
	iBefore = AbsDiff (g_iStartSelection, g_iFakeCaret)
	TypeCurrentScriptKey ()
	sVal = GetElementValue (oEdit)
	QtMovePreviousWord (sVal, TRUE)
	iAfter = AbsDiff (g_iStartSelection, g_iFakeCaret)
	if iAfter > iBefore then
		SayMessage (OT_STATUS, msgSelected)
	elif g_iFakeCaret > 0 then
		SayMessage (OT_STATUS, msgDeselected)
	endIf
	UpdateQtEditBraille (sVal)
EndScript

Script VlcHome ()
	var
		object oEdit,
		string sVal

	if IsInGoToTimeField () then
		GoToSelectPart (VLC_GOTO_HOURS)
		return
	endIf
	if UserBufferIsActive () || !IsInQtEditableText () then
		PerformScript JAWSHome ()
		return
	endIf
	oEdit = GetFocusedUIAElement ()
	SyncQtEditState (oEdit)
	g_sTypeBuffer = ""
	g_iStartSelection = -1
	TypeCurrentScriptKey ()
	g_iFakeCaret = 0
	sVal = GetElementValue (oEdit)
	if !StringIsBlank (sVal) then
		QtSpeakCharAt (sVal, 0)
		UpdateQtEditBraille (sVal)
	endIf
EndScript

Script VlcSelectHome ()
	var
		object oEdit,
		string sVal,
		int bHadSel

	if UserBufferIsActive () || !IsInQtEditableText () then
		PerformScript SelectFromStartOfLine ()
		return
	endIf
	oEdit = GetFocusedUIAElement ()
	SyncQtEditState (oEdit)
	g_sTypeBuffer = ""
	if g_iStartSelection < 0 then
		g_iStartSelection = g_iFakeCaret
		bHadSel = FALSE
	else
		bHadSel = TRUE
	endIf
	TypeCurrentScriptKey ()
	g_iFakeCaret = 0
	sVal = GetElementValue (oEdit)
	if !StringIsBlank (sVal) then
		QtSpeakRange (sVal, 0, g_iStartSelection)
		if !bHadSel || g_iFakeCaret < g_iStartSelection then
			SayMessage (OT_STATUS, msgSelected)
		else
			SayMessage (OT_STATUS, msgDeselected)
		endIf
		UpdateQtEditBraille (sVal)
	endIf
EndScript

Script VlcEnd ()
	var
		object oEdit,
		string sVal

	if IsInGoToTimeField () then
		GoToSelectPart (VLC_GOTO_SECONDS)
		return
	endIf
	if UserBufferIsActive () || !IsInQtEditableText () then
		PerformScript JAWSEnd ()
		return
	endIf
	oEdit = GetFocusedUIAElement ()
	SyncQtEditState (oEdit)
	g_sTypeBuffer = ""
	g_iStartSelection = -1
	TypeCurrentScriptKey ()
	sVal = GetElementValue (oEdit)
	g_iFakeCaret = StringLength (sVal)
	UpdateQtEditBraille (sVal)
EndScript

Script VlcSelectEnd ()
	var
		object oEdit,
		string sVal,
		int bHadSel

	if UserBufferIsActive () || !IsInQtEditableText () then
		PerformScript SelectToEndOfLine ()
		return
	endIf
	oEdit = GetFocusedUIAElement ()
	SyncQtEditState (oEdit)
	g_sTypeBuffer = ""
	if g_iStartSelection < 0 then
		g_iStartSelection = g_iFakeCaret
		bHadSel = FALSE
	else
		bHadSel = TRUE
	endIf
	TypeCurrentScriptKey ()
	sVal = GetElementValue (oEdit)
	g_iFakeCaret = StringLength (sVal)
	if !StringIsBlank (sVal) then
		if !bHadSel || g_iFakeCaret > g_iStartSelection then
			QtSpeakRange (sVal, g_iStartSelection, g_iFakeCaret)
			SayMessage (OT_STATUS, msgSelected)
		else
			SayMessage (OT_STATUS, msgDeselected)
		endIf
		UpdateQtEditBraille (sVal)
	endIf
EndScript

Script VlcDelete ()
	var
		object oEdit,
		string sOldVal,
		string sNewVal

	if IsInGoToTimeField () then
		GoToClearPart ()
		return
	endIf
	if UserBufferIsActive () || !IsInQtEditableText () then
		PerformScript Delete ()
		return
	endIf
	oEdit = GetFocusedUIAElement ()
	SyncQtEditState (oEdit)
	g_sTypeBuffer = ""
	sOldVal = GetElementValue (oEdit)
	TypeCurrentScriptKey ()
	if g_iStartSelection >= 0 then
		QtRemoveSelection (sOldVal)
		UpdateQtEditBraille (GetElementValue (oEdit))
		return
	endIf
	Delay (VLC_DELAY_SHORT)
	sNewVal = GetElementValue (oEdit)
	if !StringIsBlank (sNewVal) && g_iFakeCaret < StringLength (sNewVal) then
		QtSpeakCharAt (sNewVal, g_iFakeCaret)
	endIf
	UpdateQtEditBraille (sNewVal)
EndScript

Script VlcBackSpace ()
	var
		object oEdit,
		string sOldVal

	if IsInGoToTimeField () then
		GoToClearPart ()
		return
	endIf
	if UserBufferIsActive () || !IsInQtEditableText () then
		PerformScript BackSpace ()
		return
	endIf
	oEdit = GetFocusedUIAElement ()
	SyncQtEditState (oEdit)
	g_sTypeBuffer = ""
	sOldVal = GetElementValue (oEdit)
	if g_iStartSelection >= 0 then
		TypeCurrentScriptKey ()
		QtRemoveSelection (sOldVal)
		UpdateQtEditBraille (GetElementValue (oEdit))
		return
	endIf
	if !StringIsBlank (sOldVal) && g_iFakeCaret > 0 then
		QtSpeakCharAt (sOldVal, g_iFakeCaret - 1)
	endIf
	TypeCurrentScriptKey ()
	if g_iFakeCaret > 0 then
		g_iFakeCaret = g_iFakeCaret - 1
	endIf
	UpdateQtEditBraille (GetElementValue (oEdit))
EndScript

Script VlcControlBackSpace ()
	var
		object oEdit,
		string sOldVal

	if UserBufferIsActive () || !IsInQtEditableText () then
		TypeCurrentScriptKey ()
		return
	endIf
	oEdit = GetFocusedUIAElement ()
	SyncQtEditState (oEdit)
	g_sTypeBuffer = ""
	sOldVal = GetElementValue (oEdit)
	if g_iStartSelection >= 0 then
		QtMovePreviousWord (sOldVal, TRUE)
		TypeCurrentScriptKey ()
		QtRemoveSelection (sOldVal)
		UpdateQtEditBraille (GetElementValue (oEdit))
		return
	endIf
	QtMovePreviousWord (sOldVal, FALSE)
	TypeCurrentScriptKey ()
	SayMessage (OT_STATUS, msgSelectionRemoved)
	UpdateQtEditBraille (GetElementValue (oEdit))
EndScript

Script VlcControlDelete ()
	var
		object oEdit,
		string sOldVal,
		int iOldCaret

	if UserBufferIsActive () || !IsInQtEditableText () then
		TypeCurrentScriptKey ()
		return
	endIf
	oEdit = GetFocusedUIAElement ()
	SyncQtEditState (oEdit)
	g_sTypeBuffer = ""
	sOldVal = GetElementValue (oEdit)
	if g_iStartSelection >= 0 then
		QtMoveNextWord (sOldVal, TRUE)
		TypeCurrentScriptKey ()
		QtRemoveSelection (sOldVal)
		UpdateQtEditBraille (GetElementValue (oEdit))
		return
	endIf
	iOldCaret = g_iFakeCaret
	QtMoveNextWord (sOldVal, TRUE)
	TypeCurrentScriptKey ()
	SayMessage (OT_STATUS, msgSelectionRemoved)
	g_iFakeCaret = iOldCaret
	UpdateQtEditBraille (GetElementValue (oEdit))
EndScript

Script VlcCut ()
	var
		object oEdit,
		string sOldVal

	if UserBufferIsActive () then
		TypeCurrentScriptKey ()
		return
	endIf
	if !IsInQtEditableText () then
		if TryCutPlaylistTracks (FALSE) then
			return
		endIf
		TypeCurrentScriptKey ()
		return
	endIf
	oEdit = GetFocusedUIAElement ()
	SyncQtEditState (oEdit)
	sOldVal = GetElementValue (oEdit)
	TypeCurrentScriptKey ()
	QtRemoveSelection (sOldVal)
	UpdateQtEditBraille (GetElementValue (oEdit))
EndScript

Script VlcSaySelectedText ()
	var
		object oEdit,
		string sVal

	if UserBufferIsActive () || !IsInQtEditableText () then
		PerformScript SaySelectedText ()
		return
	endIf
	oEdit = GetFocusedUIAElement ()
	SyncQtEditState (oEdit)
	sVal = GetElementValue (oEdit)
	if g_iStartSelection < 0 || g_iFakeCaret == g_iStartSelection || StringIsBlank (sVal) then
		PerformScript SaySelectedText ()
		return
	endIf
	SayMessage (OT_STATUS, msgSelected)
	QtSpeakRange (sVal, g_iStartSelection, g_iFakeCaret)
EndScript

; =============================================================================
; SECTION 13: Script Version (Insert+Q), Hotkey Help, Screen Help & Diagnostics
; =============================================================================

Script ScriptFileName ()
	ScriptAndAppNames (FormatString (msgVlcScriptName, VLC_SCRIPT_REVISION))
EndScript

Script VlcDiagnostics ()
	var
		handle hFg,
		object oMain,
		object oFocus,
		object oTree,
		object oRes,
		object oVol,
		collection colCtrls,
		collection colRows,
		string sMsg

	hFg = GetForegroundWindow ()
	oMain = GetUIAElementForHandle (hFg)
	oFocus = GetFocusedUIAElement ()
	sMsg = "VLC Rev " + VLC_SCRIPT_REVISION
	sMsg = sMsg + "; FgClass=" + GetWindowClass (hFg)
	sMsg = sMsg + "; IsMain=" + IntToString (IsMainWindowElement (oMain))
	sMsg = sMsg + "; InMenu=" + IntToString (IsInMenu ())
	sMsg = sMsg + "; InMainPlay=" + IntToString (IsVlcMainPlaybackWindow ())
	if oFocus then
		sMsg = sMsg + "; FocusType=" + IntToString (oFocus.ControlType) + "; FocusName=" + oFocus.Name
	else
		sMsg = sMsg + "; FocusType=none"
	endIf
	oTree = GetTrackContainerForElement (oFocus)
	if oTree then
		oRes = ResolveFocusedPlaylistItem (oTree, oFocus)
		colRows = GetPlaylistRows (oTree, oRes)
		sMsg = sMsg + "; PlRows=" + IntToString (CollectionItemCount (colRows))
		if oRes then
			sMsg = sMsg + "; PlRes=" + oRes.Name + " (idx=" + IntToString (GetPlaylistRowIndex (colRows, oRes)) + ", cells=" + IntToString (GetPlaylistRowCellCount (oRes)) + ", sig=" + GetPlaylistRowSignature (oRes) + ")"
		else
			sMsg = sMsg + "; PlRes=none"
		endIf
	endIf
	if oMain then
		colCtrls = GetPlaybackControls (oMain)
		sMsg = sMsg + "; Ctrls=" + IntToString (CollectionItemCount (colCtrls))
		oVol = GetVolumeDisplayElement (oMain)
		if oVol then
			sMsg = sMsg + "; Vol=" + GetElementValue (oVol)
		else
			sMsg = sMsg + "; Vol=none"
		endIf
		sMsg = sMsg + "; Time=" + GetStatusBarTimeRaw (oMain)
	endIf
	SayMessage (OT_USER_BUFFER, sMsg)
EndScript

Script HotKeyHelp ()
	if UserBufferIsActive () then
		UserBufferDeactivate ()
	endIf
	UserBufferClear ()
	UserBufferAddText (msgVlcHotKeyHelp)
	UserBufferActivate ()
	JAWSTopOfFile ()
	SayAll ()
EndScript

Script ScreenSensitiveHelp ()
	if UserBufferIsActive () then
		UserBufferDeactivate ()
		return
	endIf
	if IsInGoToTimeField () then
		SayMessage (OT_USER_BUFFER, msgScreenSensitiveHelpGoToTime)
		return
	endIf

	if IsTimeLayerActive () then
		g_iTimeLayerUntilTick = 0
		return
	endIf
	if IsInMediaInfoEdit () then
		SayMessage (OT_USER_BUFFER, msgScreenSensitiveHelpMediaInfo)
		return
	endIf
	if IsInPlaylistItem () then
		SayMessage (OT_USER_BUFFER, msgScreenSensitiveHelpPlaylist)
		return
	endIf
	if IsInQtEditableText () then
		SayMessage (OT_USER_BUFFER, msgScreenSensitiveHelpEdit)
		return
	endIf
	if IsVlcMainPlaybackWindow () then
		SayMessage (OT_USER_BUFFER, msgScreenSensitiveHelpMain)
		return
	endIf
	PerformScript ScreenSensitiveHelp ()
EndScript

; =============================================================================
; SECTION 13: Go to Time Digit, Space & Page Key Scripts
; (These keys are bound everywhere in VLC, so elsewhere they keep doing what
; they do without this script)
; =============================================================================

Void Function PerformQuickNavDigit (string sDigit)
	; Default JAWS scripts of the digits in the Virtual Viewer
	if sDigit == "1" then
		PerformScript MoveToNextHeadingLevelOne ()
	elif sDigit == "2" then
		PerformScript MoveToNextHeadingLevelTwo ()
	elif sDigit == "3" then
		PerformScript MoveToNextHeadingLevelThree ()
	elif sDigit == "4" then
		PerformScript MoveToNextHeadingLevelFour ()
	elif sDigit == "5" then
		PerformScript MoveToNextHeadingLevelFive ()
	elif sDigit == "6" then
		PerformScript MoveToNextHeadingLevelSix ()
	elif sDigit == "7" then
		PerformScript SpeakPlaceMarkerN (1)
	elif sDigit == "8" then
		PerformScript SpeakPlaceMarkerN (2)
	elif sDigit == "9" then
		PerformScript SpeakPlaceMarkerN (3)
	else
		PerformScript SpeakPlaceMarkerN (4)
	endIf
EndFunction

Script VlcGoToDigit ()
	var
		string sDigit

	sDigit = StringRight (GetCurrentScriptKeyName (), 1)
	if UserBufferIsActive () then
		if QuickKeyNavigationModeActive () then
			PerformQuickNavDigit (sDigit)
		else
			TypeCurrentScriptKey ()
		endIf
		return
	endIf
	if IsInGoToTimeField () then
		GoToTypeDigit (StringToInt (sDigit))
		return
	endIf
	TypeCurrentScriptKey ()
	TrackQtTypedKey (sDigit)
EndScript

Script VlcGoToSpace ()
	if UserBufferIsActive () then
		PerformScript VirtualSpacebar ()
		return
	endIf
	if IsInGoToTimeField () then
		GoToSay (GoToTimeText ())
		return
	endIf
	if IsGoToResetButton () then
		TypeCurrentScriptKey ()
		GoToResetPressed ()
		return
	endIf
	TypeCurrentScriptKey ()
	TrackQtTypedKey ("space")
EndScript

Script VlcPageUp ()
	if IsInGoToTimeField () then
		GoToChangeValue (10)
		return
	endIf
	if SayAllInProgress () then
		PerformScript IncreaseVoiceRateTemporary ()
		return
	endIf
	PerformScript JAWSPageUp ()
EndScript

Script VlcPageDown ()
	if IsInGoToTimeField () then
		GoToChangeValue (-10)
		return
	endIf
	if SayAllInProgress () then
		PerformScript DecreaseVoiceRateTemporary ()
		return
	endIf
	PerformScript JAWSPageDown ()
EndScript
