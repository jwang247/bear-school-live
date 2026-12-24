#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
node build/pack.mjs
swiftc -O native/Studio.swift native/Recognition.swift native/WindowReader.swift tests/Bench.swift -o dist/SchoolBench
dist/SchoolBench "$@"
