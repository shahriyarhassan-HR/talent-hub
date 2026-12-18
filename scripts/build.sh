#!/usr/bin/env bash
# build.sh — makes two ready folders in dist/:
#   dist/website    -> upload to GitHub Pages / Netlify / Cloudflare Pages (free)
#   dist/extension  -> load in Chrome (chrome://extensions -> Load unpacked) or zip for the Web Store
# No npm, no bundler. It only copies files.
set -e
cd "$(dirname "$0")/.."
VERSION=$(grep '"version"' extension/manifest.json | sed -E 's/.*"([0-9.]+)".*/\1/')
rm -rf dist && mkdir -p dist/website dist/extension
cp -r app/* dist/website/
cp -r extension/* dist/extension/
mkdir -p dist/extension/app && cp -r app/* dist/extension/app/
(cd dist/extension && zip -qr "../talent-hub-extension-v$VERSION.zip" .)
echo "Built v$VERSION -> dist/website, dist/extension, dist/talent-hub-extension-v$VERSION.zip"
