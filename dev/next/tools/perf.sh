# milliseconds per picture: bash dev/next/tools/perf.sh '[["redbullring","dry",0],["singapore","heavy",0]]'   (circuit, weather, view; WHO and ROOT as in pics.sh, uses the last build)
S=".tmp"; R="${ROOT:-dev/next}"; if [ "$WHO" ]; then O="$S/$WHO"; else O="$S"; fi; mkdir -p "$O/pics"
printf 'const ARGS=%s;\n' "$1" > "$O/perf.js"; cat "$R/tools/perf.js" >> "$O/perf.js"; node "$R/tools/snap.mjs" "$O/game.html" "$O/pics" "$O/perf.js" --brave --limit 58
