#!/bin/sh
# Собирает папку site/ из app/index.html, данных и файлов приложения.
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
APP=${1:-$HERE/app}
rm -rf "$HERE/site" && mkdir -p "$HERE/site"
cp -R "$APP/data" "$HERE/site/data"
cp "$HERE/sw.js" "$HERE/manifest.webmanifest" "$HERE"/icon-*.png "$HERE/apple-touch-icon.png" "$HERE/site/"
printf 'User-agent: *\nDisallow: /\n' > "$HERE/site/robots.txt"
{
  printf '<!doctype html>\n<html lang="ru">\n<head>\n<meta charset="utf-8">\n'
  printf '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
  printf '<meta name="robots" content="noindex, nofollow">\n<meta name="theme-color" content="#FFFFFF">\n'
  printf '<link rel="manifest" href="/manifest.webmanifest" crossorigin="use-credentials">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n'
  printf '<style>body{margin:0}img{max-width:100%%}</style>\n'
  grep -v '^<meta charset="utf-8">$' "$APP/index.html"
  printf '\n</html>\n'
} > "$HERE/site/index.html"
echo "site/ готова: $(du -sh "$HERE/site" | cut -f1)"
