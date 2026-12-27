# builds the game for tests and runs steps in it: bash dev/next/tools/game.sh "<steps>" [snap options]
S=".tmp"
node dev/next/build.mjs src/main.js "$S/game.html" --assets "circuits.gz=data/circuits.gz,maps.bin=data/maps.bin,sky.jpg=lab/sky.jpg,car.gz=data/car.gz" && a="$1" && shift && timeout 115 node dev/next/tools/snap.mjs "$S/game.html" "$S/pics" -e "$a" "$@"
