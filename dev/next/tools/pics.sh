# builds the game and takes pictures: bash dev/next/tools/pics.sh "await at('redbullring');await go(12,'a',0)"   (go = seconds, name, view 0 driver 1 onboard 2 nose 3 chase; see tools/go.js)
# WHO=name gives a build and picture folder of its own (<scratch>/name), ROOT=folder uses another copy of dev/next, NOBUILD=1 takes the last build
S=".tmp"; R="${ROOT:-dev/next}"; if [ "$WHO" ]; then O="$S/$WHO"; else O="$S"; fi; mkdir -p "$O/pics"
[ "$NOBUILD" ] || node "$R/build.mjs" src/main.js "$O/game.html" --assets "circuits.gz=data/circuits.gz,maps.bin=data/maps.bin,sky.jpg=lab/sky.jpg,car.gz=data/car.gz" || exit 1
a="$(cat "$R/tools/go.js") $1"; shift; node "$R/tools/snap.mjs" "$O/game.html" "$O/pics" -e "$a" --brave --limit 55 "$@"
