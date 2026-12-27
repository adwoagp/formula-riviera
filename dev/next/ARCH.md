# How the new version is put together

Read `../HANDOVER.md` first for what the player wants and the rules. This file fixes names, units and interfaces so that parts can be made separately.

## Conventions

- Metres, seconds, kilograms, radians. World: x = east, z = south, y = up. Heading `psi`: forward = (sin psi, 0, cos psi), right = (-cos psi, 0, sin psi). Yaw rate, steering, curvature, sideways values: positive = right.
- Circuit coordinates: `s` metres along the centre line from the finish line, `lat` metres to the right of it.
- ES modules in `src/`, bundled by esbuild into one classic script in one HTML file that is opened by double click (`file://`, no network, no module workers from files; blob: and data: addresses work).
- Code: plain modern JavaScript, short clear names, comments in plain English that say why. No frameworks. No globals except `window.game`.
- **No real team, driver, sponsor or series names or logos.** Player's team is Voltara, car number 7. Real circuit names are allowed.
- Text for the player: short, plain English, readable from a sofa at 1920x1080.
- Storage key `formula-riviera-2`, never `formula-riviera`.
- Never write outside `dev/next/` and your scratch folder. Do not touch `formula-riviera.html`, `dev/src`, `dev/docs`, `dev/tests`. No downloads without the player's permission. No git.

## Folders

| Path | What | Owner |
|---|---|---|
| `src/sim/` | driving and race, no page, runs in Node | main session |
| `src/gfx/` | picture (three.js WebGPU + TSL) | main session |
| `src/audio/` | sound | audio agent |
| `src/talk/` | commentary | commentary agent |
| `src/ui/` | menus, on-screen display | commentary agent |
| `tests/` | Node tests, run with `node dev/next/tests/<name>.mjs` | all |
| `tools/snap.mjs` | runs a page in a hidden browser on the real graphics card, takes pictures | all |
| `build.mjs` | bundles an entry file and assets into one HTML file | main session |

## The race object (`src/sim/race.js`)

`race.tick()` moves everything by 1/240 s. Useful fields:

- `race.cars` array of `Car`; `race.me` the player's car; `race.order` cars in race order (updated ten times a second)
- `race.state` `'grid' | 'race'`, `race.light` seconds since the grid was formed, `race.lit` lamps lit 0..5, `race.raceT` race time in s, `race.finished` player has finished
- `race.o` options: `mode 'race' | 'free' | 'quali'`, `laps`, `level 0..2`, `rivals`, `weather 'dry' | 'light' | 'heavy' | 'change'`, `help 0..2`, `brakeHelp 0..2`, `dmg 'full' | 'visual' | 'off'`
- `race.w` weather: `rain` 0..1.2 how hard it rains now, `film` 0..2 water on the road (0 dry, .3 damp, 1 streaming), `line` 0..1 how far the racing line has dried, `pud` 0..1 puddles
- `race.tyre` `'S' | 'I' | 'W'` (slick, intermediate, full wet)
- `race.gap(a, b)` seconds car b is behind car a
- `race.T` the circuit: `L` length, `samp(array, s)`, arrays `hl`, `hr` (metres to the left and right white line), `line`, `prof` (best speed), `kap`, `cy`; `race.nextCorner[i] = {d, side}`
- `race.events` list filled during `tick`; the main loop hands each event to sound, commentary, display and effects, then empties it

Car fields: `x z psi vx vy r` (forward and sideways speed, yaw rate), `ax ay` (m/s2 without gravity), `s lat dist` (dist = metres raced, negative before the first crossing of the line), `gear rpm shift shiftDir`, `ers` 0..1, `drsOpen` 0/1, `xf xr` use of the front and rear grip (1 = best grip, above = sliding), `off` wheels off the road 0..4, `w[0..3]` wheels front left, front right, rear left, rear right with `t` (0 road, 1 kerb, 2 run-off tarmac, 3 grass, 4 gravel), `Fz`, `om` (rad/s), `k` slip ratio, `h` height of the surface under it, `hd` its speed, `r` roughness 0..1, `w` water film, `p` puddle; `uN.thr uN.brk uN.del` the pedals and the front wheel angle in use; `tow dirty` slipstream and dirty air 0..1; `lap laps[] lapT sec[] best valid pos done out dmg{fl fr rw wh[]}`; `no` index of a rival (0..), `me` on the player's car; `scr` time of the last scrape along a wall or car

Events (`e.t`; every one also has `at` = race clock): `light {n}`, `go`, `lapStart`, `sector {n 0|1, time, split}`, `lap {lap, time, sec[3], best, valid}`, `rivalLap {c, lap, time}`, `finish {c, me}`, `pos {c, from, to}`, `touch {a, b, J, x, z, side, me}` (J = change of speed in m/s: below 1 a rub, 2 to 4 a real knock, above 6 a crash), `wall {c, J, into, x, z, side, soft, me}`, `break {c, part 'fl' | 'fr' | 'rw' | 'wh0'..'wh3', lvl .5 | 1, me}`, `out {c, J, me}`, `mistake {c}`, `reset {c, me}`, `drs`. `c`, `a`, `b` are indexes into `race.cars`; `e.time` = seconds since the start of the event.

## The picture (`src/gfx/`)

three.js 0.187 `WebGPURenderer` + TSL, everything in one scene drawn by `Post.render` (own temporal anti-aliasing, motion blur, glow, film curve). No textures from outside: surfaces are calculated on the graphics card while loading (`bake.js`), or drawn on a canvas, or worked out in the material from the world position.

**Light in real units.** 1 = 10,000 lux. Sun 9.6, blue sky about 2 on level ground, rain clouds about 1.3, floodlit road at night .1 to .2. `materials` get real albedos (linear): tarmac .08 to .12, grass (.06, .108, .024), concrete .3, white paint .6, fresh leaves (.07, .12, .03), dark steel .05. Never brighten a material to "fix" a picture; the exposure is set by `World.mood` (day .74 × …, night 26). A lit window at night is about .05 to .4, a lamp face 20 to 40, a red signal lamp by day 5, at night .3.

**Build once per circuit:** `World.build(T, info)` makes one `THREE.Group`. `T` = `Track` (arrays per 2 m sample `i`: `cx cy cz tx tz hl hr bank slope kap line prof wallL wallR outL outR`; `T.at(i)` wraps, `T.samp(array, s)` interpolates, `T.place(s, lat)` gives a world point with height). `wallL/R` = distance of the barrier from the centre line, `outL/R` = where the shaped verge ends and open land begins. `Ground` (`terrain.js`): `Gd.verge(i, lat)` height beside the road, `Gd.h(x, z)` height of the land. `info` = the circuit: `id name theme night len hill geo`, `T.paved` = street circuit. `world.live.push((dt, race, cam) => …)` for things that move by themselves. Fill `T.crowd` (Float32Array(T.N), 0..1 = how near and full the stands are; the sound uses it) and `T.tunnel` (0..1).

**Speed rules.** Everything along the lap of one kind = one mesh or one `InstancedMesh`, whatever its number; no object per piece, no traversal per frame. `frustumCulled = false` for whole-lap meshes. Few materials (each one costs start-up time), no material per circuit if a uniform will do. Budget: the whole picture must stay under 16 ms on the graphics card in the worst scene (night, heavy rain, 20 cars at the start, Singapore: now 10.7 ms at 1920x1080), processor under 4 ms per picture.

**Shadows:** `castShadow = true` and `layers.enable(2)` is set for you when the group is built (`g.traverse` at the end of `World.build`); four squares around the car up to 420 m. Things further than that cast none.

**Traps**
- On an `InstancedMesh`, `positionLocal/normalLocal` in a material already contain the instance matrix. Use `positionGeometry/normalGeometry`, or `positionWorld`.
- A material with its own `vertexNode/positionNode` that moves things or builds shapes from attributes needs the right screen movement, otherwise it smears: `m.mrtNode = mrt({ velocity: stillVelocity(positionWorld) })` (post.js) for things that stand still. Lit displays and lamps that change by themselves: `m.mrtNode = live()`.
- `alphaTest`/`discard` with noise (`interleavedGradientNoise`) is resolved by the anti-aliasing; real transparency is only for glass and must not write depth.
- Fresnel makes flat pictures of leaves or people white: use `MeshPhysicalNodeMaterial` with `specularIntensity: 0`.
- Normals: `m.normalNode` is in view space. Triangles: counter-clockwise seen from the front.
- Work for the graphics card during loading goes through `later(draw, done)` in `bake.js`, never straight away: all graphics programs are prepared in parallel behind the loading bar (`warm.js`), and `draw` may be called more than once.
- Night: floodlights are real lights in a grid (`lamps.js`, `planLamps`). Do not add three.js lights; emissive surfaces are fine. `nightK` (carmat.js) = 1 at night, `wx.film` (roadmat.js) = 0..1 wet, `cloudy` (sky.js) = 0..1 rain clouds: use them so that things look right by night and in the wet (wet concrete is darker and shinier).
- Names of `property()`/`varyingProperty()` must be unique in the whole project; begin yours with two letters of your file.

**Tools.** `bash dev/next/tools/pics.sh "<steps>"` builds and takes pictures at 1920x1080 in about 10 s. `WHO=name` gives you your own build and picture folder (`<scratch>/name/pics/*.jpg`), `ROOT=folder` uses your own copy of `dev/next`. Steps (see `tools/go.js`): `await at('redbullring','dry'|'light'|'heavy','race'|'free')`, `await go(seconds,'name',view)` (view 0 driver, 1 onboard, 2 nose, 3 chase), `await see('name',[right,up,forward],[right,up,forward],fov)` looks from any point near the player's car, `game` = everything. `bash dev/next/tools/perf.sh '[["singapore","heavy",0]]'` measures milliseconds. One hidden browser stays open for everybody: never close it, never start others.
