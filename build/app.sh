#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
name="熊熊小学圣诞联欢会"
bundle="dist/$name.app"
res="$bundle/Contents/Resources"
mac="$bundle/Contents/MacOS"
mkdir -p "$mac" "$res"
node build/pack.mjs
node build/thanks.mjs
cp dist/index.html "$res/index.html"
cp native/presenter.mjs "$res/presenter.mjs"
cp native/Info.plist "$bundle/Contents/Info.plist"
plutil -lint "$bundle/Contents/Info.plist"
if [ -e build/icon.mjs ]; then
  node build/icon.mjs
  iconutil --convert icns --output "$res/BearSchool.icns" dist/BearSchool.iconset
fi
targets=()
for arch in arm64 x86_64; do
  swiftc -O -whole-module-optimization -target "${arch}-apple-macosx14.0" native/*.swift dist/ThanksLines.swift -o "dist/BearSchool-$arch"
  targets+=("dist/BearSchool-$arch")
done
lipo -create "${targets[@]}" -output "$mac/BearSchool"
chmod 755 "$mac/BearSchool"
codesign --force --sign - --identifier studio.bearschool.WinterParty "$bundle"
codesign --verify --deep --strict --verbose=2 "$bundle"
lipo -info "$mac/BearSchool"
cp build/start.command "dist/启动$name.command"
chmod 755 "dist/启动$name.command"
