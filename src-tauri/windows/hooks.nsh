; Installer hooks for the NSIS bundle, registered as
; `bundle.windows.nsis.installerHooks` in tauri.conf.json.
;
; This file is !include'd near the top of tauri's generated installer.nsi,
; BEFORE the template's own !defines and Var declarations. That position
; has two consequences:
;
; - Functions defined here are compiled immediately and may only reference
;   built-in variables, variables/defines declared in this file, and macros
;   from the includes that precede the hook include (MUI2/LogicLib/nsDialogs,
;   FileFunc, x64, WordFunc, StrFunc, Win\COM, Win\Propkey, Win\RestartManager).
;   Referencing the template's own vars/defines here only warns at compile
;   time and resolves to broken references at runtime.
; - The NSIS_HOOK_* macros are expanded later inside the template, where the
;   template's variables and defines already exist. State that the
;   early-compiled functions need (passive/update mode, shell context,
;   registry view) is therefore captured in NSIS_HOOK_POSTINSTALL.

; ---------------------------------------------------------------------------
; Legacy v1 (Inno Setup) detection and removal
; ---------------------------------------------------------------------------

; v1 was distributed via Inno Setup (setup.iss) with the AppId
; {997D2843-19B3-4AB4-A879-8AC56ACA26D4} (the doubled '{{' in the .iss file
; is an escaped literal brace). Inno Setup names the uninstall registry key
; "<AppId>_is1", hence the suffix. v1's product name matches v2's, but its
; uninstall key does not, so v2's own reinstall detection never sees a v1
; installation.
!define LEGACY_V1_NAME "Fallout 76 Quick Configuration"
!define LEGACY_V1_EXE "Fo76ini.exe"
!define LEGACY_V1_UNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\{997D2843-19B3-4AB4-A879-8AC56ACA26D4}_is1"

Var LegacyV1Found          ; 1 when a v1 installation was detected
Var LegacyV1InstallDir     ; v1's install location, from its InstallLocation value
Var LegacyV1Dialog         ; window handle of the custom page dialog
Var LegacyV1Checkbox       ; window handle of the "uninstall v1" checkbox
Var LegacyV1CheckboxState  ; ${BST_CHECKED} when the user wants v1 removed
Var LegacyV1Passive        ; copy of $PassiveMode, captured in NSIS_HOOK_POSTINSTALL
Var LegacyV1Update         ; copy of $UpdateMode, captured in NSIS_HOOK_POSTINSTALL
Var LegacyV1ShellAll       ; 1 when installing in the all-users shell context
Var LegacyV1RegView64      ; 1 when the template selected the 64-bit registry view

; Copy of tauri's `IsShortcutTarget` (includes/shell.nsh), which is only
; defined after this file is included. Pushes 1 when the shortcut points at
; the given target, 0 otherwise. Clobbers $0-$3 like the original.
; MAX_PATH and SLGP_RAWPATH are defined by shell.nsh itself, too late for
; this file, so define them here as well (/ifndef keeps both definitions
; compatible).
!define /ifndef MAX_PATH 260
!define /ifndef SLGP_RAWPATH 0x4
!macro LegacyV1ShortcutTarget shortcut target
  StrCpy $3 0
  !insertmacro ComHlpr_CreateInProcInstance ${CLSID_ShellLink} ${IID_IShellLink} r0 ""
  ${If} $0 P<> 0
    ${IUnknown::QueryInterface} $0 '("${IID_IPersistFile}", .r1)'
    ${If} $1 P<> 0
      Push "${shortcut}"
      ${IPersistFile::Load} $1 '(s, ${STGM_READ})'
      System::Alloc MAX_PATH
      Pop $2
      ${IShellLink::GetPath} $0 '(.r2, ${MAX_PATH}, 0, ${SLGP_RAWPATH})'
      ${If} $2 == "${target}"
        StrCpy $3 1
      ${EndIf}
      System::Free $2
      ${IUnknown::Release} $1 ""
    ${EndIf}
    ${IUnknown::Release} $0 ""
  ${EndIf}
  Push $3
!macroend

; Probes one registry root in the currently selected registry view and sets
; $LegacyV1Found/$LegacyV1InstallDir on the first hit.
!macro LegacyV1Probe root
  ${If} $LegacyV1Found = 0
    ReadRegStr $LegacyV1InstallDir ${root} "${LEGACY_V1_UNINSTKEY}" "InstallLocation"
    ${If} $LegacyV1InstallDir != ""
      StrCpy $LegacyV1Found 1
    ${EndIf}
  ${EndIf}
!macroend

; Detects a legacy v1 installation. v1 was a 32-bit Inno Setup installer and
; could be installed per-machine or per-user, so probe both registry views
; and both roots. This changes the registry view; NSIS_HOOK_POSTINSTALL
; re-applies the template's SetContext afterwards to restore it.
Function FindLegacyV1
  StrCpy $LegacyV1Found 0
  StrCpy $LegacyV1InstallDir ""

  SetRegView 32
  !insertmacro LegacyV1Probe HKLM
  !insertmacro LegacyV1Probe HKCU
  SetRegView 64
  !insertmacro LegacyV1Probe HKLM
  !insertmacro LegacyV1Probe HKCU
FunctionEnd

; Custom page asking whether to remove the detected legacy v1 installation.
; Declared in NSIS_HOOK_PREFINISHPAGE, so it sits between the installation
; page and the finish page. Skipped (like tauri's own reinstall page) when
; no v1 was found or when the installer runs passively or as an update.
Function PageLegacyV1
  ${If} $LegacyV1Found = 0
  ${OrIf} $LegacyV1Passive = 1
  ${OrIf} $LegacyV1Update = 1
    Abort
  ${EndIf}

  !insertmacro MUI_HEADER_TEXT "Legacy version detected" "Fallout 76 Quick Configuration v1 is still installed"

  nsDialogs::Create 1018
  Pop $LegacyV1Dialog

  ${NSD_CreateLabel} 0 0 100% 12u "Setup found the legacy v1 version of Fallout 76 Quick Configuration."
  Pop $0
  ${NSD_CreateLabel} 0 14u 100% 12u "When left checked, v1's program files, shortcuts and registry entries are removed."
  Pop $0
  ${NSD_CreateLabel} 0 28u 100% 12u "Your settings, profiles and INI backups are kept either way."
  Pop $0

  ${NSD_CreateCheckBox} 0 46u 100% 12u "Uninstall Fallout 76 Quick Configuration v1 (legacy)"
  Pop $LegacyV1Checkbox
  SendMessage $LegacyV1Checkbox ${BM_SETCHECK} ${BST_CHECKED} 0

  nsDialogs::Show
FunctionEnd

Function PageLegacyV1Leave
  ${NSD_GetState} $LegacyV1Checkbox $LegacyV1CheckboxState
  ${If} $LegacyV1CheckboxState = ${BST_CHECKED}
    Call RemoveLegacyV1
    ; Simple feedback that the checked option was applied; the removal
    ; itself is best-effort and not verified here.
    MessageBox MB_OK|MB_ICONINFORMATION "Fallout 76 Quick Configuration v1 (legacy) has been uninstalled."
  ${EndIf}
FunctionEnd

; Deletes the start menu and desktop shortcuts that still point at v1's
; binary. Runs once per shell context; the target check ensures v2's own
; shortcuts (same file names, but targeting f76qc2.exe) are never deleted.
Function RemoveLegacyV1Shortcuts
  !insertmacro LegacyV1ShortcutTarget "$SMPROGRAMS\${LEGACY_V1_NAME}.lnk" "$LegacyV1InstallDir\${LEGACY_V1_EXE}"
  Pop $R0
  ${If} $R0 = 1
    Delete "$SMPROGRAMS\${LEGACY_V1_NAME}.lnk"
  ${EndIf}

  !insertmacro LegacyV1ShortcutTarget "$DESKTOP\${LEGACY_V1_NAME}.lnk" "$LegacyV1InstallDir\${LEGACY_V1_EXE}"
  Pop $R0
  ${If} $R0 = 1
    Delete "$DESKTOP\${LEGACY_V1_NAME}.lnk"
  ${EndIf}
FunctionEnd

; Removes the legacy v1 installation: its uninstall registry key, shortcuts
; pointing at v1's binary, and its program files. Never touches
; "$LOCALAPPDATA\Fallout 76 Quick Configuration" (v2 reuses v1's config
; folder, see utils/paths.rs) or the INI backups in My Games.
Function RemoveLegacyV1
  ; Registry key in both views and roots; v1 was a 32-bit installer and could
  ; be per-user or per-machine. Restore the view the template selected.
  SetRegView 32
  DeleteRegKey HKLM "${LEGACY_V1_UNINSTKEY}"
  DeleteRegKey HKCU "${LEGACY_V1_UNINSTKEY}"
  SetRegView 64
  DeleteRegKey HKLM "${LEGACY_V1_UNINSTKEY}"
  DeleteRegKey HKCU "${LEGACY_V1_UNINSTKEY}"
  ${If} $LegacyV1RegView64 = 1
    SetRegView 64
  ${Else}
    SetRegView 32
  ${EndIf}

  ${If} $LegacyV1InstallDir == ""
    Return
  ${EndIf}

  ; Only touch directories that demonstrably contain v1 artifacts, so a stale
  ; or hand-edited registry value cannot wipe an unrelated folder.
  ${IfNot} ${FileExists} "$LegacyV1InstallDir\${LEGACY_V1_EXE}"
  ${AndIfNot} ${FileExists} "$LegacyV1InstallDir\unins000.exe"
    Return
  ${EndIf}

  ; Shortcuts in both shell contexts, then restore the context the install
  ; mode selected (captured in NSIS_HOOK_POSTINSTALL).
  SetShellVarContext all
  Call RemoveLegacyV1Shortcuts
  SetShellVarContext current
  Call RemoveLegacyV1Shortcuts
  ${If} $LegacyV1ShellAll = 1
    SetShellVarContext all
  ${Else}
    SetShellVarContext current
  ${EndIf}

  ; Program files. v1 was a .NET Framework app (executable plus DLLs) whose
  ; files lived at the top level or in the four folders below; v2 is a static
  ; Rust binary whose only top-level files are f76qc2.exe and uninstall.exe,
  ; with everything else under resources\. Deleting by pattern therefore
  ; cannot hit v2's files, even when both versions share the same install
  ; directory (which is the default for both).
  Delete "$LegacyV1InstallDir\Fo76ini.*"
  Delete "$LegacyV1InstallDir\updater.*"
  Delete "$LegacyV1InstallDir\unins000.*"
  Delete "$LegacyV1InstallDir\*.dll"
  Delete "$LegacyV1InstallDir\*.pdb"
  Delete "$LegacyV1InstallDir\*.xml"
  Delete "$LegacyV1InstallDir\*.wav"
  Delete "$LegacyV1InstallDir\Attribution.txt"
  Delete "$LegacyV1InstallDir\autocomplete.txt"
  RMDir /r "$LegacyV1InstallDir\7z"
  RMDir /r "$LegacyV1InstallDir\Archive2"
  RMDir /r "$LegacyV1InstallDir\DefaultINI"
  RMDir /r "$LegacyV1InstallDir\locales"

  ; Remove the install directory itself when it is empty now. If v2 installed
  ; into the same directory, its files keep the folder non-empty and this
  ; only succeeds for a v1-only directory. The deletes above set the error
  ; flag when nothing matched; clear it so later code is unaffected.
  RMDir "$LegacyV1InstallDir"
  ClearErrors
FunctionEnd

; Runs at the end of the install section, before the custom page is shown.
; The template's variables and defines exist at this expansion point, so
; capture everything the early-compiled page functions need, run the v1
; detection, and restore the registry view via the template's own SetContext.
!macro NSIS_HOOK_POSTINSTALL
  StrCpy $LegacyV1Passive $PassiveMode
  StrCpy $LegacyV1Update $UpdateMode

  ; Shell context the install mode selected, to restore after removal
  ; probed both contexts. MultiUser.nsh keeps $MultiUser.InstallMode and
  ; the shell context in sync.
  !if "${INSTALLMODE}" == "currentUser"
    StrCpy $LegacyV1ShellAll 0
  !else if "${INSTALLMODE}" == "perMachine"
    StrCpy $LegacyV1ShellAll 1
  !else
    ${If} $MultiUser.InstallMode == "AllUsers"
      StrCpy $LegacyV1ShellAll 1
    ${Else}
      StrCpy $LegacyV1ShellAll 0
    ${EndIf}
  !endif

  ; Registry view the template's SetContext selected, mirroring its logic.
  StrCpy $LegacyV1RegView64 0
  ${If} ${RunningX64}
    !if "${ARCH}" == "x64"
      StrCpy $LegacyV1RegView64 1
    !else if "${ARCH}" == "arm64"
      StrCpy $LegacyV1RegView64 1
    !endif
  ${EndIf}

  Call FindLegacyV1
  !insertmacro SetContext
!macroend

; Declares the custom page. Expanded right before !insertmacro MUI_PAGE_FINISH
; in the template, so the page order is: installation -> legacy v1 question
; -> finish.
!macro NSIS_HOOK_PREFINISHPAGE
  Page custom PageLegacyV1 PageLegacyV1Leave
!macroend

; Pre-existing hook, kept as it was: delete the config folder on uninstall
; when the user checked the uninstaller's "delete app data" checkbox.
;
; $DeleteAppDataCheckboxState is declared by the template's uninstall confirm
; page (includes/pages/uninstall-confirm.nsh) and this macro is expanded at
; the end of the uninstall section, where that variable exists. Tauri's own
; uninstaller only removes "$APPDATA\<bundle id>" and "$LOCALAPPDATA\<bundle
; id>", but v2 stores its config in "$LOCALAPPDATA\Fallout 76 Quick
; Configuration" (see utils/paths.rs) — the same folder name v1 used — so
; this hook removes that folder as well. The config is per-user, hence
; SetShellVarContext current.
; https://github.com/tauri-apps/tauri/blob/dev/crates/tauri-bundler/src/bundle/windows/nsis/installer.nsi
!macro NSIS_HOOK_POSTUNINSTALL
  ; Delete the config folder if the checkbox is checked
  ${If} $DeleteAppDataCheckboxState = ${BST_CHECKED}
    SetShellVarContext current
    RmDir /r "$LOCALAPPDATA\Fallout 76 Quick Configuration"
  ${EndIf}
!macroend
