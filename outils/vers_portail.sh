#!/bin/bash
# Convert the nine captures into the portal pictures (1280x720, 480x270, vignette 640x360).
here="$(cd "$(dirname "$0")/.." && pwd)"
src="${1:-$here/.tmp/photos}"
dst="${2:-$HOME/Projets/jeux/portail_jeux/img/porta-fracta-manipulus}"
mkdir -p "$dst"
for n in 1 2 3 4 5 6 7 8 9; do
  convert "$src/$n.png" -resize 1280x720! -quality 82 "$dst/$n.jpg"
  convert "$src/$n.png" -resize 480x270! -quality 80 "$dst/v$n.jpg"
done
convert "$src/6.png" -resize 640x360! -quality 82 "$dst/vignette.jpg"
ls "$dst" | wc -l
