; Uninstall also removes the "start with Windows" entry that Auri registers for itself.
!macro customUnInstall
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Auri"
!macroend
