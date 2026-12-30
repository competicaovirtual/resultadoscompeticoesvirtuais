Unicode true
!include MUI2.nsh
!define NOME "Raia Virtual"
!define CHAVE "Software\Microsoft\Windows\CurrentVersion\Uninstall\RaiaVirtual"
Name "${NOME}"
OutFile "${SAIDA}"
InstallDir "$LOCALAPPDATA\Programs\Raia Virtual"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SetCompressorDictSize 32
BrandingText "${NOME} ${VERSAO}"
VIProductVersion "${VERSAO}.0"
VIAddVersionKey "ProductName" "${NOME}"
VIAddVersionKey "FileDescription" "Instalador da ${NOME}"
VIAddVersionKey "FileVersion" "${VERSAO}"
VIAddVersionKey "ProductVersion" "${VERSAO}"
VIAddVersionKey "LegalCopyright" "Virtual Sports Results"
!define MUI_ICON "${ICONE}"
!define MUI_UNICON "${ICONE}"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Raia Virtual.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Abrir a Raia Virtual"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "PortugueseBR"
Section
  nsExec::Exec 'taskkill /IM "Raia Virtual.exe" /F'
  Sleep 800
  ; pasta fixa do programa: retira os arquivos da versão anterior
  RMDir /r "$LOCALAPPDATA\Programs\Raia Virtual"
  SetOutPath "$INSTDIR"
  File /r "${ORIGEM}\*"
  WriteUninstaller "$INSTDIR\Desinstalar.exe"
  CreateShortCut "$DESKTOP\Raia Virtual.lnk" "$INSTDIR\Raia Virtual.exe"
  CreateShortCut "$SMPROGRAMS\Raia Virtual.lnk" "$INSTDIR\Raia Virtual.exe"
  WriteRegStr HKCU "${CHAVE}" "DisplayName" "${NOME}"
  WriteRegStr HKCU "${CHAVE}" "DisplayVersion" "${VERSAO}"
  WriteRegStr HKCU "${CHAVE}" "Publisher" "Virtual Sports Results"
  WriteRegStr HKCU "${CHAVE}" "DisplayIcon" "$INSTDIR\Raia Virtual.exe"
  WriteRegStr HKCU "${CHAVE}" "UninstallString" '"$INSTDIR\Desinstalar.exe"'
  WriteRegDWORD HKCU "${CHAVE}" "NoModify" 1
  WriteRegDWORD HKCU "${CHAVE}" "NoRepair" 1
SectionEnd
Section Uninstall
  nsExec::Exec 'taskkill /IM "Raia Virtual.exe" /F'
  Sleep 800
  Delete "$DESKTOP\Raia Virtual.lnk"
  Delete "$SMPROGRAMS\Raia Virtual.lnk"
  RMDir /r "$LOCALAPPDATA\Programs\Raia Virtual"
  DeleteRegKey HKCU "${CHAVE}"
SectionEnd
