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
  ; ícone com o número da versão no nome: o Windows guarda a imagem antiga quando o nome não muda
  File "/oname=raia-virtual-${VERSAO}.ico" "${ICONE}"
  WriteUninstaller "$INSTDIR\Desinstalar.exe"
  Delete "$DESKTOP\Raia Virtual.lnk"
  Delete "$SMPROGRAMS\Raia Virtual.lnk"
  CreateShortCut "$DESKTOP\Raia Virtual.lnk" "$INSTDIR\Raia Virtual.exe" "" "$INSTDIR\raia-virtual-${VERSAO}.ico" 0
  CreateShortCut "$SMPROGRAMS\Raia Virtual.lnk" "$INSTDIR\Raia Virtual.exe" "" "$INSTDIR\raia-virtual-${VERSAO}.ico" 0
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
  WriteRegStr HKCU "${CHAVE}" "DisplayName" "${NOME}"
  WriteRegStr HKCU "${CHAVE}" "DisplayVersion" "${VERSAO}"
  WriteRegStr HKCU "${CHAVE}" "Publisher" "Virtual Sports Results"
  WriteRegStr HKCU "${CHAVE}" "DisplayIcon" "$INSTDIR\raia-virtual-${VERSAO}.ico"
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
