#!/bin/zsh
set -e
cd -- "${0:A:h}"
binary="./熊熊小学圣诞联欢会.app/Contents/MacOS/BearSchool"
if [[ ! -x "$binary" ]]; then
  print '请将此启动文件与「熊熊小学圣诞联欢会.app」放在同一文件夹。'
  exit 1
fi
print '熊熊小学圣诞联欢会 · 本机启动'
if [[ "${1:-}" != "--verify" ]]; then "$binary" --verify; fi
exec "$binary" "$@"
