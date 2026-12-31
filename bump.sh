#!/bin/bash
set -e
CUR=$(cat VERSION 2>/dev/null || echo "0.5.47")
MODE="${1:-patch}"
IFS='.' read -r X Y Z <<< "$CUR"
X=$((10#$X)); Y=$((10#$Y)); Z=$((10#$Z))
if [ "$MODE" = "major" ]; then
  X=$((X + 1)); Y=0; Z=0
elif [ "$MODE" = "minor" ]; then
  Y=$((Y + 1)); Z=0
else
  Z=$((Z + 1))
fi
NEXT="${X}.${Y}.${Z}"
VTAG=$(printf "%d%02d%03d" "$X" "$Y" "$Z")
echo "$NEXT" > VERSION
sed -i '' "s/app\.js?v=[0-9]*/app.js?v=$VTAG/" index.html
sed -i '' "s/phoenix-v[0-9.]*/phoenix-v$NEXT/" sw.js
sed -i '' "s/PHX_APP_VERSION = \"[0-9.]*\"/PHX_APP_VERSION = \"$NEXT\"/" src/ui/app.js
sed -i '' "s/>v[0-9.]*<\/div>/>v$NEXT<\/div>/" index.html
rm -rf ~/phoenix-network-backup-stable ~/phoenix-network-backup-"$NEXT"
mkdir -p ~/phoenix-network-backup-stable ~/phoenix-network-backup-"$NEXT"
cp -R VERSION bump.sh index.html manifest.json sw.js src assets relay.js build.js ~/phoenix-network-backup-stable/
cp -R VERSION bump.sh index.html manifest.json sw.js src assets relay.js build.js ~/phoenix-network-backup-"$NEXT"/
echo "OK: SemVer версия $NEXT (кэш ?v=$VTAG) сохранена в ~/phoenix-network-backup-$NEXT"
