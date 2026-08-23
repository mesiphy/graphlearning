; Tauri 2.11's generated silent downgrade check relies on a comparison value that
; is initialized by an interactive-only page. Re-check the installed version in
; the install section so /S and interactive installs enforce the same policy.
!macro NSIS_HOOK_PREINSTALL
  ReadRegStr $R8 SHCTX "${UNINSTKEY}" "DisplayVersion"
  ${If} $R8 != ""
    nsis_tauri_utils::SemverCompare "${VERSION}" "$R8"
    Pop $R9
    ${If} $R9 = -1
      SetErrorLevel 1638
      ${IfNot} ${Silent}
        MessageBox MB_ICONSTOP|MB_OK "A newer LearnBranch version ($R8) is already installed. Uninstall it before installing ${VERSION}."
      ${EndIf}
      Abort
    ${EndIf}
  ${EndIf}
!macroend
