# builds the test bench and takes pictures: bash dev/next/tools/lab.sh "<steps>"
S=".tmp"
node dev/next/build.mjs src/lab.js "$S/lab.html" --assets "${ASSETS:-track.json=lab/track.json,asph.jpg=../assets/asphalt_track_Diffuse.jpg,asphN.jpg=../assets/asphalt_track_nor_gl.jpg,grass.jpg=../assets/leafy_grass_Diffuse.jpg,sky.jpg=lab/sky.jpg}" && timeout 110 node dev/next/tools/snap.mjs "$S/lab.html" "$S/pics" -e "$1"
