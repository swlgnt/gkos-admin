#!/bin/sh
# Installs the APK on the emulator, launches it, and prints the crash log (if any).
set -x
adb install -r app.apk
adb logcat -c
adb shell am start -W -n id.gkost.admin/.MainActivity
sleep 30
echo "===== PROCESS ====="
adb shell pidof id.gkost.admin || echo "APP NOT RUNNING (crashed)"
echo "===== FATAL / JS ERRORS ====="
adb logcat -d -v brief | grep -E -A40 "FATAL EXCEPTION|AndroidRuntime|ReactNativeJS|E/ReactNative|SoLoader|UnsatisfiedLink|libc +: Fatal|DEBUG +:" | head -300
echo "===== APP LOG (pid) ====="
adb logcat -d -v brief | grep -iE "gkost|expo|ReactNative" | tail -120
adb exec-out screencap -p > screen.png || true
exit 0
