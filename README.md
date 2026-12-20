# 6.3 Astra Exploration

Fly through a musical solar system and explore six complete globes. Pick a planet, land, then walk over the horizon or glide around the world. Each planet has four landmarks to discover. Take off from anywhere to return to orbit.

## Play

Download the repository, extract it, and open **index.html** in a modern browser. The game generates its own art and sound. It runs offline without dependencies or a build step.

Try **Rings** first for the view across the dunes. Press **Play** to hear the planets. Each plays a note in E minor pentatonic as it crosses the light beam. In full system view, drag a planet along its path to change the rhythm. The mixer changes tempo or generates a new arrangement.

## Explore a planet

Press **P** to open a map of the terrain. The white arrow shows your location and heading. Pick a numbered landmark, choose the landing site or tap anywhere to set a custom pin. You'll turn to face your destination. Follow the diamond with **W** or the touch stick. The distances show the shortest route over the globe.

Press **G** to glide, then hold **Shift** while moving to boost. Press **G** again to touch down. Approaching within 10 metres on foot records a landmark. Press **H** on the surface to face the landing site.

These miniature worlds have different sizes and gravity. The table gives the distance around each globe at its reference radius. A boosted glide around Jade takes about 22 seconds.

| Planet | Landing site      | Circumference | Note | Orbit length |
| ------ | ----------------- | ------------- | ---- | ------------ |
| Jade   | Verdant highlands | 1.63 km       | E5   | 2 beats      |
| Frost  | Ice fields        | 1.92 km       | B4   | 3 beats      |
| Ember  | Basalt valley     | 2.17 km       | G4   | 4 beats      |
| Iris   | Violet basin      | 2.39 km       | D4   | 6 beats      |
| Rings  | Amber dunes       | 3.02 km       | A3   | 8 beats      |
| Tide   | Tidal flats       | 2.64 km       | E2   | 12 beats     |

Your discoveries, tempo and arrangement stay in local browser storage when available. The original six discoveries count toward the 24 landmarks.

## Controls

| Action                                                                     | Input                                                |
| -------------------------------------------------------------------------- | ---------------------------------------------------- |
| Visit a planet                                                             | Click it, use the destination controls, or press 1–6 |
| Orbit or look around                                                       | Drag                                                 |
| Zoom                                                                       | Scroll or pinch                                      |
| Fly, walk or glide                                                         | W A S D                                              |
| Descend or ascend in space                                                 | Q / E                                                |
| Boost or run                                                               | Hold Shift                                           |
| Planet map                                                                 | P                                                    |
| Glide or touch down                                                        | G                                                    |
| Face the landing site on the surface or return to the system view in space | H                                                    |
| Land or take off                                                           | L                                                    |
| Turn or look up and down on foot                                           | Arrow keys                                           |
| Jump                                                                       | Space                                                |
| Toggle music                                                               | M                                                    |
| Open the discovery log                                                     | J                                                    |
| Show controls                                                              | ?                                                    |

On a touchscreen, drag the landscape to look around. Use the left stick to move and push it all the way to run or boost. Tap **Map** or **Glide** for longer journeys. The game uses WebGL 2 for the detailed scenery and includes a simpler software renderer.

## Development

The browser loads plain scripts in the order listed in index.html. The flight renderer, surface renderer and music engine share the same simulation clock. The terrain uses a cube projected onto a sphere with shared edges. Walking, the relief map and both renderers use the same terrain mesh. The camera follows the local vertical and carries its heading across the poles.

With Node.js 20 or later, run the world tests or build a portable single-file copy.

```sh
node --test
node tools/pack.cjs
```

The tests check closed terrain, repeatable scenery, obstacle collisions, complete circuits on foot and in glide mode, pole crossings, and routes to all 24 landmarks. The portable copy appears in `dist/6.3-Astra-Exploration.html`.
