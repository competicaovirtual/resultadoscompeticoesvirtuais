#!/bin/bash
# Abre o aplicativo num Android emulado, toca em Ligar e em REMAR e confere o que a tela mostra. Usado pelo GitHub Actions.
set -euo pipefail
S=$ANDROID_HOME; PATH=$S/cmdline-tools/latest/bin:$S/platform-tools:$S/emulator:$PATH; IMG='system-images;android-34;google_apis;x86_64'; APP=com.virtualsportsresults.pm5virtual
echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm.rules >/dev/null; sudo udevadm control --reload-rules; sudo udevadm trigger --name-match=kvm
{ yes || true; } | sdkmanager --install "$IMG" emulator platform-tools >/dev/null
export ANDROID_AVD_HOME=$HOME/avd; mkdir -p "$ANDROID_AVD_HOME"   # sem isto, os dois programas procuram em pastas diferentes
echo no | avdmanager create avd -n t -k "$IMG" -d pixel_tablet --force >/dev/null
emulator -avd t -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect >/tmp/emulador.log 2>&1 &
E=$!; pronto() { [ "$(timeout 10 adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]; }
for _ in $(seq 60); do pronto && break; kill -0 $E 2>/dev/null || break; sleep 3; done
pronto || { echo "::error::o emulador não abriu: $(grep -E 'ERROR|FATAL|PANIC|WARNING' /tmp/emulador.log | tail -5 | tr '\n' '|')"; tail -30 /tmp/emulador.log; exit 1; }
adb install -r "$(dirname "$0")/app/build/outputs/apk/debug/app-debug.apk"
for p in BLUETOOTH_ADVERTISE BLUETOOTH_CONNECT; do adb shell pm grant $APP android.permission.$p; done
adb shell cmd bluetooth_manager enable || true; adb logcat -c; adb shell am start -W -n $APP/.Tela
tela() { adb shell uiautomator dump /sdcard/t.xml >/dev/null 2>&1 || true; adb shell cat /sdcard/t.xml 2>/dev/null | grep -oE '(text|content-desc)="[^"]+"' | sed -E 's/^[^"]*"//; s/"$//' || true; }
toca() { local b; for _ in $(seq 20); do adb shell uiautomator dump /sdcard/t.xml >/dev/null 2>&1 || true; b=$(adb shell cat /sdcard/t.xml | grep -oE "<node[^>]*text=\"$1\"[^>]*>" | head -1 | grep -oE '\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]' || true); [ -n "$b" ] && { read -r a c d e <<<"$(tr -c '0-9\n' ' ' <<<"$b")"; adb shell X=$(((a + d) / 2)) Y=$(((c + e) / 2)); adb shell input tap $X $Y; return; }; sleep 3; done; echo "::error::botão $1 não apareceu: $(tela | tr '\n' '|')"; adb logcat -d -s AndroidRuntime | tail -30; exit 1; }
toca Ligar; for _ in $(seq 12); do sleep 2; T=$(tela); grep -qE 'Pronto para conectar|Não funcionou' <<<"$T" && break; done
N=$(adb shell settings get secure bluetooth_name | tr -d '\r'); toca REMAR; sleep 5; adb shell input tap $X $Y; sleep 14   # a tela só pode ser lida parada
echo "::notice::Android: nome Bluetooth=$N | $(tela | tr '\n' '|')"
adb logcat -d -s AndroidRuntime | grep -A15 FATAL && exit 1
grep -q 'Pronto para conectar' <<<"$T"; grep -qE '^PM5 VIRT[0-9]{5}$' <<<"$N"
toca Desligar; sleep 3; D=$(adb shell settings get secure bluetooth_name | tr -d '\r'); echo "::notice::Nome devolvido: $D"; [[ $D != PM5* ]]
