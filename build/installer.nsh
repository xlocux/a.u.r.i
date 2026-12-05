; Uninstall also removes the "start with Windows" entry that Auri registers for itself.
!macro customUnInstall
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Auri"
!macroend

; The language picked in the installer becomes Auri's UI language on first run (see applyInstallerLang in main.js).
!macro customInstall
  CreateDirectory "$APPDATAauri"
  ${If} $LANGUAGE == 1040
    FileOpen $0 "$APPDATAauriinstall-lang" w
    FileWrite $0 "it"
    FileClose $0
  ${Else}
    FileOpen $0 "$APPDATAauriinstall-lang" w
    FileWrite $0 "en"
    FileClose $0
  ${EndIf}
!macroend
