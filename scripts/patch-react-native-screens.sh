#!/usr/bin/env bash
# Patch react-native-screens SafeAreaView.kt to fix Kotlin compilation error

FILE="node_modules/react-native-screens/android/src/main/java/com/swmansion/rnscreens/safearea/SafeAreaView.kt"

if [ -f "$FILE" ]; then
  echo "Patching $FILE..."
  # Fix line 109: Convert Insets to EdgeInsets before comparison
  sed -i 's/if (newSystemInsets != currentSystemInsets)/if (EdgeInsets.fromInsets(newSystemInsets) != currentSystemInsets)/g' "$FILE"
  echo "Patch applied successfully!"
else
  echo "Warning: $FILE not found"
fi
