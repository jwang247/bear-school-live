#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
node build/pack.mjs
node build/thanks.mjs
cp native/presenter.mjs dist/presenter.mjs
swiftc -O native/Studio.swift native/HostBridge.swift native/Recognition.swift native/WindowReader.swift native/ThanksBridge.swift native/PublicThanks.swift dist/ThanksLines.swift tests/Bench.swift -o dist/SchoolBench
dist/SchoolBench "$@"
