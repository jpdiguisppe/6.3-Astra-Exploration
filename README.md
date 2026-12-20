# 6.3 Astra Exploration

Fly through a six-planet musical solar system. Pick a planet, land, and follow the diamond to a landmark. Get within 10 metres to add it to your discovery log. Take off whenever you're ready for the next world.

## Play

Download the repository, extract it, and open **index.html** in a modern browser. The game generates its own art and sound. It runs offline without dependencies or a build step.

Try **Rings** first for the view across the dunes. Press **Play** to hear the planets. Each plays a note in E minor pentatonic as it crosses the light beam. In full system view, drag a planet along its path to change the rhythm. The mixer changes tempo or generates a new arrangement.

| Planet | Landing site | Note | Orbit length |
| --- | --- | --- | --- |
| Jade | Verdant highlands | E5 | 2 beats |
| Frost | Ice fields | B4 | 3 beats |
| Ember | Basalt valley | G4 | 4 beats |
| Iris | Violet basin | D4 | 6 beats |
| Rings | Amber dunes | A3 | 8 beats |
| Tide | Tidal flats | E2 | 12 beats |

Each planet has a handcrafted landmark in a procedurally generated landing region. You can roam up to 155 metres from the landing point. Each world has its own gravity. Your discoveries, tempo and arrangement stay in local browser storage when available.

## Controls

| Action | Input |
| --- | --- |
| Visit a planet | Click it, use the destination controls, or press 1–6 |
| Orbit or look around | Drag |
| Zoom | Scroll or pinch |
| Fly freely or walk | W A S D |
| Descend or ascend in space | Q / E |
| Boost or run | Hold Shift |
| Return to the system view from space | H |
| Land or take off | L |
| Turn or look up and down on foot | Arrow keys |
| Jump | Space |
| Toggle music | M |
| Open the discovery log | J |
| Show controls | ? |

On a touchscreen, use the left stick to walk, drag the landscape to look around, and tap the jump button. The game uses WebGL 2 for the detailed scenery and includes a simpler software renderer.

## Development

The browser loads plain scripts in the order listed in index.html. The flight renderer, surface renderer and music engine share the same simulation clock. The terrain mesh also supplies the heights used for walking and collision checks.

With Node.js 20 or later, run the world tests or build a portable single-file copy.

```sh
node --test
node tools/pack.cjs
```

The tests check terrain, repeatable geometry, obstacle collisions and the walking route to all six landmarks. The portable copy appears in `dist/6.3-Astra-Exploration.html`.
