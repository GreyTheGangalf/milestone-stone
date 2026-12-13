; Milestone Stone — extra uninstall step for the NSIS installer (electron-builder).
; "Start with Windows" in the tray writes a value under the Run key, named after
; the app's AppUserModelId (the appId in package.json). Remove it on uninstall
; so Windows does not try to start a program that is gone.
; The data folder %USERPROFILE%\.milestone-stone is kept on purpose.
!macro customUnInstall
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "com.greythegangalf.milestone-stone"
!macroend