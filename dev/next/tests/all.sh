# all 36 circuits in the page, three windows side by side, and one sheet of small pictures: bash dev/next/tests/all.sh [seconds] [weather]     (uses the last build)
S=".tmp"; R="${ROOT:-dev/next}"; if [ "$WHO" ]; then O="$S/$WHO"; else O="$S"; fi; A="${1:-14}"; X="${2:-dry}"; k=0
for L in "monaco barcelona monza spa silverstone suzuka interlagos austin redbullring" "budapest zandvoort montreal melbourne shanghai bahrain jeddah miami madrid" "baku singapore mexico lasvegas lusail abudhabi imola nurburgring hockenheim" "sepang istanbul mugello riviera park forest harbour desert airfield"; do k=$((k+1)); (printf 'const IDS="%s".split(" "),AT=%s,WX="%s";\n' "$L" "$A" "$X"; cat "$R/tests/all.js") > "$O/all$k.js"; node "$R/tools/snap.mjs" "$O/game.html" "$O/pics" "$O/all$k.js" --brave --limit 110 | grep -v "^picture" & done; wait
python - "$O/pics" <<'P'
import sys
from PIL import Image, ImageDraw
P=sys.argv[1];ids="monaco barcelona monza spa silverstone suzuka interlagos austin redbullring budapest zandvoort montreal melbourne shanghai bahrain jeddah miami madrid baku singapore mexico lasvegas lusail abudhabi imola nurburgring hockenheim sepang istanbul mugello riviera park forest harbour desert airfield".split()
for half in (0,1):
    W=Image.new('RGB',(1920,1620))
    for k,i in enumerate(ids[half*18:half*18+18]):
        try: im=Image.open(f'{P}/all-{i}.jpg').resize((640,360) if False else (480,270))
        except Exception: continue
        W.paste(im,((k%4)*480,(k//4)*270)); ImageDraw.Draw(W).text(((k%4)*480+8,(k//4)*270+6),i,fill=(255,255,0))
    W.save(f'{P}/all{half+1}.jpg',quality=88)
P
