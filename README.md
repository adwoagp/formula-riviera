# Formula Riviera

A realistic Formula One style racing game in one HTML file. It runs in the browser and works without internet.

**[Play it in the browser](https://adwoagp.github.io/formula-riviera/)**

[![Cockpit at night](docs/cockpit.jpg)](https://adwoagp.github.io/formula-riviera/)

## Play

Open the link above in Brave, Edge or Chrome on a computer, or download `index.html` and open it with a double click. It needs a graphics card with WebGPU. The first start takes about 15 seconds.

| Key | What it does |
|---|---|
| Mouse | Steer |
| Left button, W | Gas |
| Right button, S | Brake |
| Space | Boost |
| B, T, E | Pit stop, next tyres, battery mode |
| C, R, H, M, Esc | Change view, back on the road, display, sound, pause |
| Mouse wheel | Steering speed |

30 real circuits and 6 invented ones, 19 rivals, day, night and rain, tyres that wear, pit stops and penalties. A season of 24 races with points, TV cameras and a replay after each race.

![Before the start](docs/grid.jpg)

![Replay](docs/replay.jpg)

## Build

```
npm install
npm run build
```

This makes `index.html` again from the source.

- `dev/next/src/sim`: the driving and the race, without any graphics
- `dev/next/src/gfx`: the picture
- `dev/next/src/audio`, `talk`, `ui`: sound, commentary, menus and display
- `dev/next/tests`, `dev/next/tools`: driving tests, and the tools that make circuits, maps and the car. Some page tests and tools need further programs or data that are not in here.
- `dev/next/ARCH.md`: how the parts fit together

## Credits

Teams, drivers and sponsors are invented. Not connected with Formula 1 or any team.

- Map data © OpenStreetMap contributors, Open Database License (ODbL) 1.0. The packed maps in `dev/next/data` are made from it and offered under the same licence.
- Heights: © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
- Circuit outlines: [f1-circuits](https://github.com/bacinger/f1-circuits), MIT. Graphics: [three.js](https://threejs.org), MIT. Sky photograph: Poly Haven, CC0.

Full texts are in `THIRD-PARTY-LICENSES.txt`.
